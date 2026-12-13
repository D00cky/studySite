package br.dev.studysite.security;

import br.dev.studysite.auth.UserRepository;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.LocaleResolver;

/**
 * Idioma das mensagens de erro (Problem Details) e da validação: o locale salvo de quem está
 * logado (app_user.locale, lido do banco como em /api/auth/me) ou, para quem não está, o
 * Accept-Language. Só pt-BR e en; qualquer outra coisa cai em pt-BR.
 *
 * <p>O DispatcherServlet chama isto de forma preguiçosa: o banco só é consultado quando alguém
 * pede o locale (um erro, uma mensagem de validação), e o resultado fica no request.
 */
@Component("localeResolver")
public class UserLocaleResolver implements LocaleResolver {

    public static final Locale PT_BR = Locale.forLanguageTag("pt-BR");
    private static final String CACHE = UserLocaleResolver.class.getName() + ".locale";

    private final UserRepository users;

    UserLocaleResolver(UserRepository users) {
        this.users = users;
    }

    @Override
    public Locale resolveLocale(HttpServletRequest request) {
        if (request.getAttribute(CACHE) instanceof Locale cached) {
            return cached;
        }
        Locale locale = resolve(request);
        request.setAttribute(CACHE, locale);
        return locale;
    }

    private Locale resolve(HttpServletRequest request) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AppUser user) {
            return "en".equals(users.find(user.id()).locale()) ? Locale.ENGLISH : PT_BR;
        }
        return fromAcceptLanguage(request.getHeader("Accept-Language"));
    }

    /** Primeiro idioma suportado na ordem de preferência do cabeçalho (en-US conta como en, pt como pt-BR). */
    static Locale fromAcceptLanguage(String header) {
        if (header == null || header.isBlank()) {
            return PT_BR;
        }
        List<Locale.LanguageRange> ranges;
        try {
            ranges = Locale.LanguageRange.parse(header);
        } catch (IllegalArgumentException e) {
            return PT_BR;
        }
        return ranges.stream()
                .filter(r -> r.getWeight() > 0)
                .sorted(Comparator.comparingDouble(Locale.LanguageRange::getWeight).reversed())
                .map(r -> r.getRange().split("-")[0])
                .map(primary -> switch (primary) {
                    case "en" -> Locale.ENGLISH;
                    case "pt" -> PT_BR;
                    default -> null;
                })
                .filter(java.util.Objects::nonNull)
                .findFirst().orElse(PT_BR);
    }

    @Override
    public void setLocale(HttpServletRequest request, HttpServletResponse response, Locale locale) {
        // A preferência muda por PATCH /api/auth/me, nunca pelo resolver.
        throw new UnsupportedOperationException("Use PATCH /api/auth/me para mudar o locale.");
    }
}
