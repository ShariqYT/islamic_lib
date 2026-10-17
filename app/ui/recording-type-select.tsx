"use client";

import { SelectField } from "@/app/ui/select";
import { useI18n } from "@/app/ui/i18n";
import { recordingTypeValues, type RecordingType } from "@/lib/catalog/recording-type";

export function RecordingTypeSelect({ id, labelledBy, value, onChange, disabled }: {
  id?: string;
  labelledBy?: string;
  value: RecordingType;
  onChange: (value: RecordingType) => void;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const options = recordingTypeValues.map((type) => ({
    value: type,
    label: type === "NAAT" ? t.search.naat : t.search.nasheed,
  }));
  return <SelectField
    id={id}
    aria-labelledby={labelledBy}
    value={value}
    onValueChange={(next) => { if (recordingTypeValues.includes(next as RecordingType)) onChange(next as RecordingType); }}
    disabled={disabled}
    options={options}
  />;
}
