import logging

from django.core.cache import caches
from redis.exceptions import RedisError
from rest_framework.throttling import SimpleRateThrottle

logger = logging.getLogger(__name__)


class _LimitePorIp(SimpleRateThrottle):
    def allow_request(self, request, view):
        try:
            return super().allow_request(request, view)
        except RedisError:
            logger.warning("Redis indisponível: rate limit em memória", exc_info=True)
            # Vale só para esta requisição; a próxima tenta o Redis de novo
            self.cache = caches["memoria"]
            return super().allow_request(request, view)

    def get_cache_key(self, request, view):
        # get_ident respeita NUM_PROXIES, então X-Forwarded-For forjado não burla o limite
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class ChatPorMinuto(_LimitePorIp):
    scope = "chat_minuto"


class ChatPorHora(_LimitePorIp):
    scope = "chat_hora"


class LoginPorMinuto(_LimitePorIp):
    scope = "login_minuto"
