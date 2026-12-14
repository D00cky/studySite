package br.dev.studysite.common;

import java.util.Locale;
import org.springframework.http.HttpStatus;

/**
 * Erro de API com status HTTP e mensagem segura para mostrar ao usuário. A mensagem principal é
 * pt-BR; as mais comuns trazem também a versão em inglês, escolhida pelo locale da requisição
 * (ver security/UserLocaleResolver). Sem versão em inglês, vale a pt-BR.
 */
public class ApiException extends RuntimeException {

    private final HttpStatus status;
    private final String english;

    public ApiException(HttpStatus status, String message) {
        this(status, message, null);
    }

    public ApiException(HttpStatus status, String message, String english) {
        super(message);
        this.status = status;
        this.english = english;
    }

    public HttpStatus status() {
        return status;
    }

    /** Mensagem no idioma pedido: en quando existe a versão em inglês, senão pt-BR. */
    public String message(Locale locale) {
        return english != null && "en".equals(locale.getLanguage()) ? english : getMessage();
    }

    public static ApiException notFound(String message) {
        return new ApiException(HttpStatus.NOT_FOUND, message);
    }

    public static ApiException notFound(String message, String english) {
        return new ApiException(HttpStatus.NOT_FOUND, message, english);
    }

    public static ApiException forbidden(String message) {
        return new ApiException(HttpStatus.FORBIDDEN, message);
    }

    public static ApiException badRequest(String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, message);
    }

    public static ApiException badRequest(String message, String english) {
        return new ApiException(HttpStatus.BAD_REQUEST, message, english);
    }

    public static ApiException conflict(String message) {
        return new ApiException(HttpStatus.CONFLICT, message);
    }
}
