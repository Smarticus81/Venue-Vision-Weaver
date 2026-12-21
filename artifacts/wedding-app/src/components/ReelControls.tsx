import { useId } from "react";
import type { CreateSessionBodyReelDirection } from "@workspace/api-client-react";
import { Aperture, Focus, MoveHorizontal, Orbit } from "lucide-react";

export type ReelSettings = {
  reelDirection: CreateSessionBodyReelDirection;
  heightDifferenceCm?: number;
};

const directions = [
  ["signature", "Signature", "Follow the look", Aperture],
  ["quiet", "Quiet", "Slow push in", Focus],
  ["sweeping", "Sweeping", "Wide glide", MoveHorizontal],
  ["candid", "Candid", "Arc into a smile", Orbit],
] as const;
const distances = Array.from({ length: 65 }, (_, i) => i + 1);

export function ReelControls({
  value,
  onChange,
  together,
  disabled,
}: {
  value: ReelSettings;
  onChange: (settings: ReelSettings) => void;
  together?: string;
  disabled: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="gv-direction" disabled={disabled}>
      <legend>Direct your reel</legend>
      <div className="gv-direction__choices">
        {directions.map(([id, title, subtitle, Icon]) => (
          <label key={id} data-selected={value.reelDirection === id}>
            <input
              type="radio"
              name={name}
              value={id}
              checked={value.reelDirection === id}
              data-testid={`reel-${id}`}
              onChange={() => onChange({ ...value, reelDirection: id })}
            />
            <Icon aria-hidden size={21} strokeWidth={1.5} />
            <strong>{title}</strong>
            <span>{subtitle}</span>
          </label>
        ))}
      </div>
      <p>When a moving shot can’t match you or the venue, we use a gallery photo instead.</p>
      {together && (
        <label className="gv-scale">
          <img src={together} alt="Photo 1, as seen by the camera" />
          <span>
            <strong>Height difference</strong> · Optional
            <select
              data-testid="reel-height"
              aria-label="Height difference in photo 1"
              value={value.heightDifferenceCm ?? ""}
              onChange={(e) =>
                onChange({
                  ...value,
                  heightDifferenceCm: e.target.value === "" ? undefined : Number(e.target.value),
                })
              }
            >
              <option value="">Use the photos</option>
              <option value={0}>Same height</option>
              {["Left", "Right"].map((side, i) => (
                <optgroup key={side} label={side + " person is taller"}>
                  {distances.map((cm) => (
                    <option key={cm} value={i === 0 ? cm : -cm}>
                      {side} taller by {cm} cm ({(cm / 2.54).toFixed(1)} in)
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
            <small>Use left and right as shown in photo 1.</small>
          </span>
        </label>
      )}
    </fieldset>
  );
}
