package br.dev.studysite.dashboard;

import br.dev.studysite.common.TimeZones;
import br.dev.studysite.dashboard.DashboardRepository.ActivityEvent;
import br.dev.studysite.dashboard.DashboardRepository.StudyGap;
import br.dev.studysite.focus.FocusRepository;
import br.dev.studysite.progress.ProgressService;
import br.dev.studysite.progress.ProgressService.TopicProgress;
import br.dev.studysite.security.AppUser;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * Painel pessoal: o que a pessoa de fato fez na janela e o que ficou pendente no ciclo
 * (tentativa → evidência → revisão → autoavaliação). Tudo aqui é da própria pessoa.
 */
@RestController
@RequestMapping("/api/me")
class DashboardController {

    /** Status no início da janela e agora, pela mesma regra do ProgressService. */
    record TopicChange(String topicId, String statusAtStart, String statusNow) {
    }

    record Activity(int days, String tz, OffsetDateTime from, List<ActivityEvent> events, List<TopicChange> topics) {
    }

    private static final int MAX_DAYS = 90;
    private static final Set<String> PRACTICING_OR_ABOVE = Set.of("practicing", "evidence", "demonstrated");

    private final DashboardRepository dashboard;
    private final ProgressService progress;
    private final FocusRepository focus;

    DashboardController(DashboardRepository dashboard, ProgressService progress, FocusRepository focus) {
        this.dashboard = dashboard;
        this.progress = progress;
        this.focus = focus;
    }

    /** Janela de {@code days} dias locais, terminando hoje (no fuso dado). */
    @GetMapping("/activity")
    Activity activity(@AuthenticationPrincipal AppUser user, @RequestParam(defaultValue = "7") int days,
            @RequestParam(defaultValue = "UTC") String tz) {
        ZoneId zone = TimeZones.requireIana(tz);
        int window = Math.clamp(days, 1, MAX_DAYS);
        UUID u = user.id();
        OffsetDateTime from = LocalDate.now(zone).minusDays(window - 1L).atStartOfDay(zone).toOffsetDateTime();

        // Blocos esquecidos abertos fecham no fim planejado antes de virarem eventos.
        focus.closeStale(u);
        List<ActivityEvent> events = dashboard.events(u, from);
        Map<String, TopicProgress> now = progress.forUser(u);
        Map<String, TopicProgress> atStart = progress.forUserBefore(u, from);
        List<TopicChange> topics = dashboard.touchedTopics(u, from).stream()
                .map(id -> new TopicChange(id, progress.topic(atStart, id).status(), progress.topic(now, id).status()))
                .toList();
        return new Activity(window, tz, from, events, topics);
    }

    @GetMapping("/study-gaps")
    List<StudyGap> studyGaps(@AuthenticationPrincipal AppUser user) {
        List<StudyGap> gaps = new ArrayList<>(dashboard.recordGaps(user.id()));
        progress.forUser(user.id()).values().stream()
                .filter(p -> PRACTICING_OR_ABOVE.contains(p.status()) && p.selfLevel() == null)
                .map(TopicProgress::topicId).sorted()
                .forEach(id -> gaps.add(new StudyGap("no_self_assessment", id, null)));
        return gaps;
    }
}
