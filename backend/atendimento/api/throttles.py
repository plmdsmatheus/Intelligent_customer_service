from rest_framework.throttling import SimpleRateThrottle


class _LimitePorIp(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        # get_ident respeita NUM_PROXIES, então X-Forwarded-For forjado não burla o limite
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class ChatPorMinuto(_LimitePorIp):
    scope = "chat_minuto"


class ChatPorHora(_LimitePorIp):
    scope = "chat_hora"
