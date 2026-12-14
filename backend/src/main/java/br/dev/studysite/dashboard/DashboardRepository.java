package br.dev.studysite.dashboard;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Repository;

/**
 * Leituras do painel pessoal. Só registros da própria pessoa: toda subconsulta filtra
 * por user_id (ou requester_id, no caso de feedback recebido nos próprios pedidos).
 */
@Repository
class DashboardRepository {

    /** Evento datado. refId: resource_id em eventos de recurso, review_request.id em feedback, senão o id do registro. */
    record ActivityEvent(String type, OffsetDateTime at, String topicId, String refId) {
    }

    record StudyGap(String kind, String topicId, String refId) {
    }

    private static final int MAX_EVENTS = 500;

    /**
     * Todos os tipos de evento desde :from. Tentativa enviada usa submitted_at (registros
     * antigos sem esse valor ficam de fora). Feedback é só o de outras pessoas nos pedidos
     * da própria evidência; "accepted" vira review_accepted. Bloco de foco conta se for foco,
     * terminado e com pelo menos 1 minuto (o tempo contado é limitado ao planejado, que é >= 1).
     */
    private static final String EVENTS = """
            SELECT 'resource_' || kind AS type, created_at AS at, topic_id, resource_id AS ref_id
              FROM resource_event WHERE user_id = :u AND created_at >= :from
            UNION ALL
            SELECT 'attempt_started', started_at, topic_id, id::text
              FROM exercise_attempt WHERE user_id = :u AND started_at >= :from
            UNION ALL
            SELECT 'attempt_submitted', submitted_at, topic_id, id::text
              FROM exercise_attempt WHERE user_id = :u AND submitted_at IS NOT NULL AND submitted_at >= :from
            UNION ALL
            SELECT 'evidence_created', created_at, topic_id, id::text
              FROM evidence WHERE user_id = :u AND created_at >= :from
            UNION ALL
            SELECT 'self_assessed', created_at, topic_id, id::text
              FROM self_assessment WHERE user_id = :u AND created_at >= :from
            UNION ALL
            SELECT CASE WHEN f.verdict = 'accepted' THEN 'review_accepted' ELSE 'feedback_received' END,
                   f.created_at, e.topic_id, r.id::text
              FROM review_feedback f
              JOIN review_request r ON r.id = f.review_request_id
              JOIN evidence e ON e.id = r.evidence_id
              WHERE r.requester_id = :u AND e.user_id = :u AND f.author_id <> :u AND f.created_at >= :from
            UNION ALL
            SELECT 'focus_completed', ended_at, topic_id, id::text
              FROM focus_block
              WHERE user_id = :u AND kind = 'focus' AND ended_at IS NOT NULL AND ended_at >= :from
                AND ended_at - started_at >= interval '1 minute'
            """;

    private final JdbcClient jdbc;

    DashboardRepository(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    /** Eventos mais recentes primeiro, limitados a {@value #MAX_EVENTS}. */
    List<ActivityEvent> events(UUID userId, OffsetDateTime from) {
        return jdbc.sql("SELECT * FROM (" + EVENTS + ") ev ORDER BY at DESC, type LIMIT " + MAX_EVENTS)
                .param("u", userId).param("from", from).query(ActivityEvent.class).list();
    }

    /** Tópicos com algum evento na janela (sem o limite da lista de eventos), do mais recente ao mais antigo. */
    List<String> touchedTopics(UUID userId, OffsetDateTime from) {
        return jdbc.sql("SELECT topic_id FROM (" + EVENTS + ") ev WHERE topic_id IS NOT NULL "
                        + "GROUP BY topic_id ORDER BY max(at) DESC, topic_id")
                .param("u", userId).param("from", from).query(String.class).list();
    }

    /**
     * Pendências que vêm direto dos registros: tentativa enviada sem evidência ligada a ela e,
     * para quem tem grupo, evidência que nunca teve pedido de revisão.
     */
    List<StudyGap> recordGaps(UUID userId) {
        return jdbc.sql("""
                SELECT kind, topic_id, ref_id FROM (
                  SELECT 'attempt_without_evidence' AS kind, a.topic_id, a.id::text AS ref_id,
                         coalesce(a.submitted_at, a.updated_at) AS at, 1 AS ord
                  FROM exercise_attempt a
                  WHERE a.user_id = :u AND a.status = 'submitted'
                    AND NOT EXISTS (SELECT 1 FROM evidence e WHERE e.user_id = :u AND e.attempt_id = a.id)
                  UNION ALL
                  SELECT 'evidence_without_review', e.topic_id, e.id::text, e.created_at, 2
                  FROM evidence e
                  WHERE e.user_id = :u
                    AND NOT EXISTS (SELECT 1 FROM review_request r WHERE r.evidence_id = e.id)
                    AND EXISTS (SELECT 1 FROM group_member m WHERE m.user_id = :u)
                ) g ORDER BY ord, at DESC
                """).param("u", userId).query(StudyGap.class).list();
    }
}
