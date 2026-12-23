// T2 placeholder: real history walk arrives in T4. Every date is the build commit's date.
export type Dates = { createdAt: string; updatedAt: string };
export function pluginDates(_root: string, _plugin: string, committedAt: string): Dates {
  return { createdAt: committedAt, updatedAt: committedAt };
}
