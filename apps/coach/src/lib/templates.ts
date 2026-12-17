// Voltrix templates: ready-made programs and workouts built from the built-in exercises. Using one
// makes the trainer's own program or workout, theirs to change.

import { t, type Args } from '@/i18n';
import { templateTexts, type TemplateTexts } from '@/lib/content';
import { callRpc, rpcOrThrow } from '@/lib/rpc';
import { supabase } from '@/lib/supabase';
import { repsArgs } from '@/lib/workouts';

export type TemplateExercise = {
  name: string;
  sets: number;
  reps: string;
  rest?: number | null;
  notes?: string | null;
};
export type TemplateWorkout = { key: string; name: string; notes?: string | null; exercises: TemplateExercise[] };
export type TemplateSlot = {
  workout: string;
  weekdays: number[];
  from?: number | null;
  to?: number | null;
  note?: string | null;
};
// A workout template has no schedule.
export type TemplateBody = { workouts: TemplateWorkout[]; schedule?: TemplateSlot[] };

export type Template = {
  id: string;
  slug: string;
  kind: 'program' | 'workout';
  name: string;
  summary: string;
  level: 'beginner' | 'intermediate' | 'advanced';
  equipment: 'gym' | 'home';
  weeks: number;
  days_per_week: number;
  minutes: number;
  position: number;
  body: TemplateBody;
};

export const TEMPLATE_COLUMNS =
  'id, slug, kind, name, summary, level, equipment, weeks, days_per_week, minutes, position, body';

// A template's level as the messages take it: 'none' for a level this build does not know, which leaves it out.
export function levelCode(level: string | null | undefined): Args['coach.programs.templateLine.workout']['level'] {
  return level === 'beginner' || level === 'intermediate' || level === 'advanced' ? level : 'none';
}

export async function loadTemplates(): Promise<Template[]> {
  const { data, error } = await supabase.from('voltrix_templates').select(TEMPLATE_COLUMNS).order('position');
  if (error) throw error;
  return (data ?? []) as Template[];
}

export async function loadTemplate(slug: string): Promise<Template | null> {
  const { data, error } = await supabase
    .from('voltrix_templates')
    .select(TEMPLATE_COLUMNS)
    .eq('slug', slug)
    .maybeSingle();
  if (error) throw error;
  return (data as Template | null) ?? null;
}

// Makes the trainer's own copy: a program template a new program, a workout template a library
// workout, or a workout in `program`. Returns the new program or workout. The copy's names, notes and worded reps are
// written in the app's language (use_voltrix_template_v2, p_texts: templateTexts()); a database without v2 copies the
// English, as before (use_voltrix_template, DESIGN 15.4).
export async function startFromTemplate(template: Pick<Template, 'id' | 'slug'>, program?: string) {
  const answer = await callRpc<string>('use_voltrix_template_v2', {
    p_template: template.id,
    p_name: null,
    p_program: program ?? null,
    p_texts: templateTexts(template.slug),
  });
  if (!answer.missing) return answer.data;
  return rpcOrThrow<string>('use_voltrix_template', {
    p_template: template.id,
    ...(program ? { p_program: program } : {}),
  });
}

// A template's texts in the app's language (content.templates.<slug>.*), or null for a template this build does not
// know, which shows the English the database sent.
export function shownTexts(template: Pick<Template, 'slug'>): TemplateTexts | null {
  return templateTexts(template.slug);
}

// The template's name and summary in the app's language.
export function templateName(template: Pick<Template, 'slug' | 'name'>) {
  return shownTexts(template)?.name ?? template.name;
}

export function templateSummary(template: Pick<Template, 'slug' | 'summary'>) {
  return shownTexts(template)?.summary ?? template.summary;
}

// "8 weeks · 3 days a week · Beginner", "Workout · 40 min · Intermediate".
export function templateSubtitle(tpl: Pick<Template, 'kind' | 'weeks' | 'days_per_week' | 'minutes' | 'level'>) {
  const level = levelCode(tpl.level);
  if (tpl.kind === 'workout') return t('coach.programs.templateLine.workout', { minutes: tpl.minutes, level });
  return t('coach.programs.templateLine.program', { weeks: tpl.weeks, days: tpl.days_per_week, level });
}

// "4 × 8 · 2 min 30 s rest". `reps`: the reps in the app's language when the template words them ("30 s"), from
// templateTexts() by position; else the template's own, which are numbers ("8", "6–8").
export function exerciseLine(e: TemplateExercise, reps?: string) {
  return t('coach.programs.templateLine.exercise', { sets: e.sets, ...repsArgs(reps ?? e.reps), ...restArgs(e.rest) });
}

function restArgs(seconds: number | null | undefined) {
  if (seconds == null) return { rest: 'none', restMinutes: 0, restSeconds: 0 } as const;
  if (seconds <= 0) return { rest: 'zero', restMinutes: 0, restSeconds: 0 } as const;
  const restMinutes = Math.floor(seconds / 60);
  const restSeconds = seconds % 60;
  if (!restMinutes) return { rest: 'seconds', restMinutes, restSeconds } as const;
  return { rest: restSeconds ? 'both' : 'minutes', restMinutes, restSeconds } as const;
}
