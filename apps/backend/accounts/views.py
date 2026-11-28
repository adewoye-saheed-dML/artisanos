from django.conf import settings
from django.middleware.csrf import get_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.tokens import RefreshToken

from core.authentication import clear_auth_cookies, enforce_csrf, set_auth_cookies

from locations.services import ensure_ward_and_polling_unit
from organizations.services import resolve_nigerian_location_hierarchy

from .serializers import (
    LoginSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserLocationUpdateSerializer,
    UserSerializer,
)


class CsrfResponseSerializer(serializers.Serializer):
    csrfToken = serializers.CharField()


class AuthUserResponseSerializer(serializers.Serializer):
    user = UserSerializer()


class DetailMessageSerializer(serializers.Serializer):
    detail = serializers.CharField()


class RefreshRequestSerializer(serializers.Serializer):
    refresh = serializers.CharField(required=False, allow_blank=True)


def _issue_auth_response(request, user, status_code=status.HTTP_200_OK):
    refresh = RefreshToken.for_user(user)
    get_token(request)
    response = Response({"user": UserSerializer(user).data}, status=status_code)
    set_auth_cookies(response, str(refresh.access_token), str(refresh))
    return response


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfCookieView(APIView):
    """Issues a CSRF cookie for browser clients."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(responses={200: CsrfResponseSerializer})
    def get(self, request):
        return Response({"csrfToken": get_token(request)})


class RegisterView(APIView):
    """Register a new artisan user and optionally create an initial organization."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=RegisterSerializer, responses={201: AuthUserResponseSerializer})
    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return _issue_auth_response(request, user, status_code=status.HTTP_201_CREATED)


class LoginView(APIView):
    """Authenticate with email/password and set HttpOnly JWT cookies."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=LoginSerializer, responses={200: AuthUserResponseSerializer})
    def post(self, request):
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data["user"]
        return _issue_auth_response(request, user, status_code=status.HTTP_200_OK)


class RefreshView(APIView):
    """Rotate refresh cookie and issue a fresh access_token cookie."""

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=RefreshRequestSerializer, responses={200: DetailMessageSerializer})
    def post(self, request):
        cookie_refresh = request.COOKIES.get(settings.AUTH_COOKIE_REFRESH)
        if cookie_refresh:
            enforce_csrf(request)
        raw_refresh = cookie_refresh or request.data.get("refresh")
        if not raw_refresh:
            return Response({"detail": "Refresh token not provided."}, status=status.HTTP_401_UNAUTHORIZED)

        try:
            old_refresh = RefreshToken(raw_refresh)
            user_id = old_refresh["user_id"]
            from .models import User

            user = User.objects.get(id=user_id, is_active=True)
            old_refresh.blacklist()
            new_refresh = RefreshToken.for_user(user)
        except (TokenError, KeyError, User.DoesNotExist):
            response = Response({"detail": "Invalid or expired refresh token."}, status=status.HTTP_401_UNAUTHORIZED)
            clear_auth_cookies(response)
            return response

        response = Response({"detail": "Token refreshed."}, status=status.HTTP_200_OK)
        set_auth_cookies(response, str(new_refresh.access_token), str(new_refresh))
        return response


class LogoutView(APIView):
    """Blacklist refresh token (if present) and clear auth cookies."""

    permission_classes = [AllowAny]

    @extend_schema(request=RefreshRequestSerializer, responses={200: DetailMessageSerializer})
    def post(self, request):
        raw_refresh = request.COOKIES.get(settings.AUTH_COOKIE_REFRESH) or request.data.get("refresh")
        if request.COOKIES.get(settings.AUTH_COOKIE_ACCESS) or request.COOKIES.get(settings.AUTH_COOKIE_REFRESH):
            enforce_csrf(request)
        if raw_refresh:
            try:
                RefreshToken(raw_refresh).blacklist()
            except TokenError:
                pass
        response = Response({"detail": "Logged out."}, status=status.HTTP_200_OK)
        clear_auth_cookies(response)
        return response


class MeView(APIView):
    """Return or update the current authenticated user's profile and Nigerian Ward/Polling Unit."""

    permission_classes = [IsAuthenticated]

    @extend_schema(responses={200: AuthUserResponseSerializer})
    def get(self, request):
        get_token(request)
        return Response({"user": UserSerializer(request.user).data})

    @extend_schema(request=UserLocationUpdateSerializer, responses={200: AuthUserResponseSerializer})
    def patch(self, request):
        serializer = UserLocationUpdateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        state, lga, ward, pu = resolve_nigerian_location_hierarchy(
            state=data.get("state"),
            lga=data.get("lga"),
            ward=data.get("ward"),
            polling_unit=data.get("polling_unit"),
        )
        ward_name = data.get("ward_name", "").strip()
        pu_name = data.get("polling_unit_name", "").strip()
        if lga is not None and (ward is None or (pu is None and pu_name)):
            if ward is not None and pu_name:
                ward, pu = ensure_ward_and_polling_unit(
                    lga=lga,
                    ward_name=ward.name,
                    polling_unit_name=pu_name,
                    landmark=data.get("landmark", ""),
                    latitude=data.get("latitude"),
                    longitude=data.get("longitude"),
                )
            elif ward_name:
                ward, pu = ensure_ward_and_polling_unit(
                    lga=lga,
                    ward_name=ward_name,
                    polling_unit_name=pu_name,
                    landmark=data.get("landmark", ""),
                    latitude=data.get("latitude"),
                    longitude=data.get("longitude"),
                )

        user = request.user
        update_fields = ["updated_at"]
        if "full_name" in data and data["full_name"].strip():
            user.full_name = data["full_name"].strip()
            update_fields.append("full_name")
        if "phone" in data:
            user.phone = data["phone"].strip()
            update_fields.append("phone")

        location_keys = {
            "state",
            "lga",
            "ward",
            "polling_unit",
            "ward_name",
            "polling_unit_name",
        }
        if any(k in request.data for k in location_keys):
            user.state = state
            user.lga = lga
            user.ward = ward
            user.polling_unit = pu
            update_fields.extend(["state", "lga", "ward", "polling_unit"])

        if "landmark" in data:
            user.landmark = data["landmark"].strip()
            update_fields.append("landmark")
        if "latitude" in data:
            user.latitude = data["latitude"]
            update_fields.append("latitude")
        if "longitude" in data:
            user.longitude = data["longitude"]
            update_fields.append("longitude")
        user.save(update_fields=update_fields)
        return Response({"user": UserSerializer(user).data})


class PasswordResetRequestView(APIView):
    """
    Foundation endpoint for password reset requests.
    Email delivery is deferred to Phase 2 notifications.
    """

    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(request=PasswordResetRequestSerializer, responses={202: DetailMessageSerializer})
    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return Response(
            {
                "detail": "If an account exists for that email, password reset instructions will be dispatched once email delivery is configured."
            },
            status=status.HTTP_202_ACCEPTED,
        )
