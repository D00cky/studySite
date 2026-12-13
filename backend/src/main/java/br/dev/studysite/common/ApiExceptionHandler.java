package br.dev.studysite.common;

import java.util.Locale;
import java.util.stream.Collectors;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class ApiExceptionHandler {

    @ExceptionHandler(ApiException.class)
    ProblemDetail handleApi(ApiException e, Locale locale) {
        return ProblemDetail.forStatusAndDetail(e.status(), e.message(locale));
    }

    // As mensagens de campo já vêm interpoladas no locale da requisição (o validador usa o LocaleResolver).
    @ExceptionHandler(MethodArgumentNotValidException.class)
    ProblemDetail handleValidation(MethodArgumentNotValidException e) {
        String detail = e.getBindingResult().getFieldErrors().stream()
                .map(f -> f.getField() + ": " + f.getDefaultMessage())
                .collect(Collectors.joining("; "));
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, detail);
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    ProblemDetail handleIntegrity(DataIntegrityViolationException e, Locale locale) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, new ApiException(HttpStatus.CONFLICT,
                "Os dados violam uma regra de integridade (valor duplicado ou combinação inválida).",
                "The data violates an integrity rule (duplicate value or invalid combination).").message(locale));
    }
}
