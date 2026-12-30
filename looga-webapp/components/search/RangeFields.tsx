export const labels = {
  from: 'Du',
  until: 'Au',
  min: 'Minimum FCFA',
  max: 'Maximum FCFA',
};
export type Bounds = Record<keyof typeof labels, string>;
export const empty: Bounds = { from: '', until: '', min: '', max: '' };
export const keys = Object.keys(labels) as (keyof Bounds)[];
export function RangeFields({
  value,
  onChange,
}: {
  value: Bounds;
  onChange: (next: Bounds) => void;
}) {
  return (
    <fieldset className="grid min-w-0 gap-2 mb-4">
      <legend className="mb-2 font-bold">Dates et budget</legend>
      {keys.map((k) => {
        const date = k === 'from' || k === 'until';
        return (
          <label key={k} className="grid min-w-0 gap-1 text-sm">
            {labels[k]}
            <input
              className="min-h-12 w-full min-w-0 rounded-lg border border-[#91859e] p-2"
              type={date ? 'date' : 'number'}
              min={date ? undefined : 0}
              value={value[k]}
              onChange={(e) => onChange({ ...value, [k]: e.target.value })}
            />
          </label>
        );
      })}
      {((value.from && value.until && value.from > value.until) ||
        (value.max && +value.min > +value.max)) && (
        <p role="alert">
          La limite supérieure doit dépasser la limite inférieure ou lui être
          égale.
        </p>
      )}
    </fieldset>
  );
}
