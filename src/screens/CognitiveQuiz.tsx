import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useT } from '@/lib/i18n';
import { errText, updateMe } from '@/lib/social';
import {
  NCS_MIN_ITEMS,
  chronotype,
  ncsScore,
  nfcLevel,
  rmeqScore,
  type Cognitive,
  type Goal,
} from '@/lib/aboutMe';
import { ABOUT_COPY, GOAL_ORDER, SLEEP_ORDER, type QuizSection } from '@/content/about';
import { useAuth } from '@/store/useAuth';
import { useNoesis } from '@/store/useNoesis';
import { Icon } from '@/components/Icon';
import { FormError, Spinner } from '@/components/forms';
import { sparkle } from '@/lib/juice';
import './screens.css';
import './social.css';

type PartId = QuizSection['id'];

interface Step {
  section: QuizSection;
  /** Index of the item inside its section. */
  item: number;
}

/** Published sample means of the NCS-6 (UK 3.58, US 3.68). */
const NCS_MEAN = 3.6;
/** Roughly 8 seconds per question. */
const secondsFor = (n: number) => Math.max(10, Math.round((n * 8) / 5) * 5);

/**
 * Cognitive-profile quiz (/profile/quiz): goal, chronotype (rMEQ), need for cognition (NCS-6)
 * and sleep. Every part is optional: pick the parts up front, skip any question, or skip the
 * rest of a part. Parts not taken this time keep their previously saved answer.
 */
export default function CognitiveQuiz() {
  const t = useT();
  const navigate = useNavigate();
  const lang = useNoesis((s) => s.settings.lang);
  const me = useAuth((s) => s.me);
  const token = useAuth((s) => s.token);
  const copy = ABOUT_COPY[lang];
  const [parts, setParts] = useState<Set<PartId>>(() => new Set(copy.quiz.map((s) => s.id)));
  const steps = useMemo<Step[]>(
    () =>
      copy.quiz
        .filter((s) => parts.has(s.id))
        .flatMap((section) => section.items.map((_, item) => ({ section, item }))),
    [copy, parts],
  );
  const [pos, setPos] = useState(-1); // -1 = intro, steps.length = result
  const [answers, setAnswers] = useState<(number | null)[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const record = (value: number | null, advance = 1) => {
    setAnswers((a) => {
      const next = [...a];
      next[pos] = value;
      return next;
    });
    // A short beat so the choice registers before the next question slides in.
    setTimeout(() => setPos((p) => p + advance), value === null ? 0 : 160);
  };

  /** Skips what is left of the current part. */
  const skipPart = () => {
    const id = steps[pos]?.section.id;
    let end = pos;
    while (steps[end]?.section.id === id) end++;
    setAnswers((a) => {
      const next = [...a];
      for (let i = pos; i < end; i++) next[i] = null;
      return next;
    });
    setPos(end);
  };

  // Answers grouped by part, in item order (null = skipped or not asked).
  const bySection = (id: PartId) =>
    steps.flatMap((s, i) => (s.section.id === id ? [answers[i] ?? null] : []));
  const prev = me?.about;
  const prevCog = prev?.cognitive;
  const goalAnswer = bySection('goal')[0];
  const sleepAnswer = bySection('sleep')[0];
  const goal: Goal | null = parts.has('goal')
    ? goalAnswer === null || goalAnswer === undefined
      ? null
      : (GOAL_ORDER[goalAnswer] ?? null)
    : (prev?.goal ?? null);
  const cognitive: Cognitive = {
    chrono: parts.has('chrono') ? rmeqScore(bySection('chrono')) : (prevCog?.chrono ?? null),
    nfc: parts.has('nfc')
      ? ncsScore(bySection('nfc').map((a) => (a === null ? null : a + 1)))
      : (prevCog?.nfc ?? null),
    sleep: parts.has('sleep')
      ? sleepAnswer === null || sleepAnswer === undefined
        ? null
        : (SLEEP_ORDER[sleepAnswer] ?? null)
      : (prevCog?.sleep ?? null),
  };

  async function save(el: HTMLElement) {
    setError(null);
    setSaving(true);
    try {
      const next = await updateMe({ about: { goal, cognitive } });
      sparkle(el, 28);
      setTimeout(() => navigate(`/u/${next.username}`), 450);
    } catch (err) {
      setError(errText(t, err));
      setSaving(false);
    }
  }

  // ── Intro: choose the parts ───────────────────────────────────────────
  if (pos < 0) {
    const toggle = (id: PartId) =>
      setParts((p) => {
        const next = new Set(p);
        if (next.has(id)) next.delete(id);
        else next.add(id);
        return next;
      });
    return (
      <div className="stack stagger quiz" style={{ '--gap': '16px' } as React.CSSProperties}>
        <section className="hero">
          <span className="eyebrow icon-eyebrow">
            <Icon name="brain" size={14} />
            {t('quiz.eyebrow')}
          </span>
          <h1>{t('quiz.title')}</h1>
          <p className="muted" style={{ maxWidth: 560 }}>
            {t('quiz.intro')}
          </p>
        </section>
        <section className="stack" style={{ '--gap': '8px' } as React.CSSProperties}>
          <span className="eyebrow">{t('quiz.pickParts')}</span>
          {copy.quiz.map((s) => {
            const on = parts.has(s.id);
            return (
              <button
                key={s.id}
                type="button"
                role="checkbox"
                aria-checked={on}
                className={`quiz-pick ${on ? 'on' : ''}`}
                onClick={() => toggle(s.id)}
              >
                <span className="quiz-check">{on && <Icon name="check" size={14} />}</span>
                <span className="grow">
                  <strong>{s.title}</strong>
                  <span className="tiny muted">
                    {t(s.items.length === 1 ? 'quiz.oneQ' : 'quiz.nQ', { n: s.items.length })} · ~
                    {secondsFor(s.items.length)} s
                  </span>
                </span>
                <span className="tiny dim quiz-part-ref">{s.ref.split(' · ')[0]}</span>
              </button>
            );
          })}
          <p className="tiny dim">{t('quiz.skipHint')}</p>
        </section>
        <p className="tiny dim">{copy.notDiagnosis}</p>
        <button
          type="button"
          className="btn primary lg block"
          disabled={steps.length === 0}
          onClick={() => {
            setAnswers([]);
            setPos(0);
          }}
        >
          {t('quiz.begin', { n: steps.length })}
          <Icon name="arrowRight" size={18} />
        </button>
      </div>
    );
  }

  // ── Result ────────────────────────────────────────────────────────────
  if (pos >= steps.length) {
    const type = cognitive.chrono === null ? null : chronotype(cognitive.chrono);
    const level = cognitive.nfc === null ? null : nfcLevel(cognitive.nfc);
    const sleep = cognitive.sleep;
    const skipped = copy.quiz.filter(
      (s) =>
        parts.has(s.id) &&
        ((s.id === 'goal' && !goal) ||
          (s.id === 'chrono' && type === null) ||
          (s.id === 'nfc' && level === null) ||
          (s.id === 'sleep' && !sleep)),
    );
    const empty = !goal && !type && !level && !sleep;
    return (
      <div className="stack stagger quiz" style={{ '--gap': '14px' } as React.CSSProperties}>
        <section className="hero">
          <span className="eyebrow icon-eyebrow">
            <Icon name="sparkle" size={14} />
            {t('quiz.resultEyebrow')}
          </span>
          <h1>{t('quiz.resultTitle')}</h1>
        </section>

        {goal && (
          <section className="card result-row">
            <div className="game-card-icon">
              <Icon name={goal === 'all' ? 'target' : goal} size={20} />
            </div>
            <div className="grow">
              <span className="tiny muted">{copy.goalNote}</span>
              <strong>{copy.goal[goal]}</strong>
            </div>
          </section>
        )}

        {type && cognitive.chrono !== null && (
          <section className="card stack" style={{ '--gap': '10px' } as React.CSSProperties}>
            <div className="row between wrap" style={{ '--gap': '8px' } as React.CSSProperties}>
              <span className="row" style={{ '--gap': '8px' } as React.CSSProperties}>
                <Icon name={type === 'evening' ? 'moon' : 'sun'} size={18} />
                <strong>{copy.chrono[type].name}</strong>
              </span>
              <span className="chip slate">{copy.chrono[type].best}</span>
            </div>
            <ScaleBar
              min={4}
              max={25}
              value={cognitive.chrono}
              zones={[
                { to: 11.5, label: copy.chrono.evening.name },
                { to: 17.5, label: copy.chrono.neither.name },
                { to: 25, label: copy.chrono.morning.name },
              ]}
            />
            <p className="small" style={{ color: 'var(--text-2)' }}>
              {copy.chrono[type].body}
            </p>
            <p className="tiny dim">rMEQ {cognitive.chrono}/25</p>
          </section>
        )}

        {level && cognitive.nfc !== null && (
          <section className="card stack" style={{ '--gap': '10px' } as React.CSSProperties}>
            <span className="row" style={{ '--gap': '8px' } as React.CSSProperties}>
              <Icon name="brain" size={18} />
              <strong>{copy.nfc[level].name}</strong>
            </span>
            <ScaleBar
              min={1}
              max={5}
              value={cognitive.nfc}
              mark={{ at: NCS_MEAN, label: t('quiz.avg') }}
            />
            <p className="small" style={{ color: 'var(--text-2)' }}>
              {copy.nfc[level].body}
            </p>
            <p className="tiny dim">NCS-6 {cognitive.nfc.toFixed(1)}/5</p>
          </section>
        )}

        {sleep && (
          <section className="card result-row">
            <div className="game-card-icon">
              <Icon name="moon" size={20} />
            </div>
            <div className="grow">
              <strong>{copy.sleep[sleep]}</strong>
              <span className="small" style={{ color: 'var(--text-2)' }}>
                {copy.sleepNote[sleep]}
              </span>
            </div>
          </section>
        )}

        {skipped.length > 0 && (
          <div className="form-note">
            <Icon name="info" size={18} />
            <span>
              {t('quiz.skipped', { parts: skipped.map((s) => s.title).join(', ') })}
              {skipped.some((s) => s.id === 'chrono') && ` ${t('quiz.chronoNeedsAll')}`}
              {skipped.some((s) => s.id === 'nfc') &&
                ` ${t('quiz.nfcNeedsSome', { n: NCS_MIN_ITEMS })}`}
            </span>
          </div>
        )}

        {!empty && (
          <details className="card quiz-sources">
            <summary className="small">{t('quiz.sources')}</summary>
            <ul className="tiny muted">
              {copy.quiz.map((s) => (
                <li key={s.id}>{s.ref}</li>
              ))}
            </ul>
            <p className="tiny dim">{copy.myths}</p>
          </details>
        )}
        <p className="tiny dim">{copy.notDiagnosis}</p>

        <FormError>{error}</FormError>
        {token && me ? (
          <button
            type="button"
            className="btn primary lg block"
            disabled={saving}
            onClick={(e) => void save(e.currentTarget)}
          >
            {saving ? <Spinner /> : <Icon name="check" size={18} />}
            {t(empty ? 'quiz.saveEmpty' : 'quiz.save')}
          </button>
        ) : (
          <Link to="/login" state={{ from: '/profile/quiz' }} className="btn primary lg block">
            {t('quiz.loginToSave')}
          </Link>
        )}
        <button type="button" className="btn ghost block" onClick={() => setPos(-1)}>
          <Icon name="refresh" size={16} />
          {t('quiz.again')}
        </button>
      </div>
    );
  }

  // ── Question ──────────────────────────────────────────────────────────
  const step = steps[pos]!;
  const { section, item } = step;
  const q = section.items[item]!;
  const firstOfSection = item === 0;
  const isScale = section.id === 'nfc';
  const lastOfSection = item === section.items.length - 1;
  return (
    <div className="stack quiz" style={{ '--gap': '16px', paddingTop: 10 } as React.CSSProperties}>
      <div className="row between">
        <button
          type="button"
          className="btn ghost sm"
          style={{ marginLeft: -12 }}
          onClick={() => setPos((p) => p - 1)}
        >
          <Icon name="arrowLeft" size={16} />
          {t('common.back')}
        </button>
        <span className="tiny muted num">
          {pos + 1}/{steps.length}
        </span>
      </div>
      <div className="quiz-progress" aria-hidden="true">
        {copy.quiz
          .filter((s) => parts.has(s.id))
          .map((s) => {
            const own = steps.filter((x) => x.section.id === s.id).length;
            const before = steps.findIndex((x) => x.section.id === s.id);
            const done = Math.max(0, Math.min(own, pos - before));
            return (
              <span key={s.id} style={{ flex: own }}>
                <span style={{ width: `${(done / own) * 100}%` }} />
              </span>
            );
          })}
      </div>

      <div key={pos} className="stack rise" style={{ '--gap': '14px' } as React.CSSProperties}>
        <span className="eyebrow">{section.title}</span>
        {firstOfSection && (
          <div className="quiz-why">
            <Icon name="info" size={16} />
            <div>
              <p className="small">{section.why}</p>
              <p className="tiny dim">{section.ref}</p>
            </div>
          </div>
        )}
        {section.stem && <p className="small muted">{section.stem}</p>}
        <h2 className="quiz-q">{q.q}</h2>
        <div className={`quiz-options ${isScale ? 'scale' : ''}`} role="radiogroup">
          {q.options.map((o, i) => (
            <button
              key={o}
              type="button"
              role="radio"
              aria-checked={answers[pos] === i}
              className={`quiz-option ${answers[pos] === i ? 'on' : ''}`}
              onClick={() => record(i)}
            >
              {isScale && <span className="quiz-dot num">{i + 1}</span>}
              <span>{o}</span>
            </button>
          ))}
        </div>
        <div className="quiz-skip">
          <button type="button" className="btn ghost sm" onClick={() => record(null)}>
            {t('quiz.skipQ')}
          </button>
          {section.items.length > 1 && !lastOfSection && (
            <button type="button" className="btn ghost sm" onClick={skipPart}>
              {t('quiz.skipPart')}
              <Icon name="arrowRight" size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/** Horizontal scale with the player's marker, optional zones and a reference tick. */
function ScaleBar({
  min,
  max,
  value,
  zones,
  mark,
}: {
  min: number;
  max: number;
  value: number;
  zones?: { to: number; label: string }[];
  mark?: { at: number; label: string };
}) {
  const pct = (v: number) => `${((v - min) / (max - min)) * 100}%`;
  let from = min;
  return (
    <div className="scale-bar">
      <div className="scale-track">
        {zones?.map((z) => {
          const left = from;
          from = z.to;
          return (
            <span
              key={z.label}
              className="scale-zone"
              style={{ left: pct(left), width: `calc(${pct(z.to)} - ${pct(left)})` }}
            />
          );
        })}
        {mark && <span className="scale-mark" style={{ left: pct(mark.at) }} title={mark.label} />}
        <span className="scale-value" style={{ left: pct(value) }} />
      </div>
      {zones ? (
        <div className="scale-labels tiny dim">
          {zones.map((z) => (
            <span key={z.label}>{z.label}</span>
          ))}
        </div>
      ) : (
        <div className="scale-labels tiny dim">
          <span>{min}</span>
          {mark && <span>{`${mark.label} ${mark.at.toFixed(1)}`}</span>}
          <span>{max}</span>
        </div>
      )}
    </div>
  );
}
