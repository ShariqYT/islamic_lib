"use client";

import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { useState, type ReactNode } from "react";

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
  disabled?: boolean;
  icon?: ReactNode;
};

export type SelectOptionGroup = { label: string; options: SelectOption[] };

/** Radix reserves "" for its placeholder state, so a selectable "all" option uses this internal token. */
const EMPTY_VALUE = "__nasheedlibrary_empty__";

type SelectFieldProps = {
  id?: string;
  /** Inside a form, the selected value is submitted under this name (FormData and GET forms keep working). */
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  options?: SelectOption[];
  groups?: SelectOptionGroup[];
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  form?: string;
  size?: "sm" | "md";
  tone?: "default" | "dark";
  icon?: ReactNode;
  className?: string;
  "aria-label"?: string;
  "aria-labelledby"?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean;
};

/**
 * Accessible, fully styled replacement for native `<select>` built on Radix UI Select.
 * - Options with an empty value and `disabled` act as the placeholder.
 * - Options with an empty value that are selectable (for example "All languages") are supported.
 */
export function SelectField({
  id,
  name,
  value,
  defaultValue,
  onValueChange,
  options = [],
  groups,
  placeholder,
  disabled,
  required,
  form,
  size = "md",
  tone = "default",
  icon,
  className,
  ...aria
}: SelectFieldProps) {
  const controlled = value !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue ?? "");
  const currentValue = controlled ? value : uncontrolledValue;
  const sourceOptions = groups ? groups.flatMap((group) => group.options) : options;
  const placeholderOption = sourceOptions.find((option) => option.value === "" && option.disabled);
  const emptyOption = sourceOptions.find((option) => option.value === "" && !option.disabled);
  const visible = (option: SelectOption) => option !== placeholderOption;
  const selected = sourceOptions.find((option) => option.value === currentValue && visible(option));
  const usesHiddenInput = Boolean(emptyOption);
  const rootValue = usesHiddenInput && currentValue === "" ? EMPTY_VALUE : currentValue;

  function handleChange(next: string) {
    const external = next === EMPTY_VALUE ? "" : next;
    if (!controlled) setUncontrolledValue(external);
    onValueChange?.(external);
  }

  const renderOption = (option: SelectOption) => (
    <SelectPrimitive.Item
      key={option.value || EMPTY_VALUE}
      value={option.value === "" ? EMPTY_VALUE : option.value}
      disabled={option.disabled}
      className="ui-select-item"
    >
      {option.icon ? <span className="ui-select-lead" aria-hidden="true">{option.icon}</span> : null}
      <span className="ui-select-item-copy">
        <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
        {option.description ? <small>{option.description}</small> : null}
      </span>
      <SelectPrimitive.ItemIndicator className="ui-select-indicator"><Check size={15} strokeWidth={2.4} aria-hidden="true" /></SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  );

  return (
    <SelectPrimitive.Root
      value={rootValue}
      onValueChange={handleChange}
      name={usesHiddenInput ? undefined : name}
      disabled={disabled}
      required={usesHiddenInput ? undefined : required}
      form={form}
    >
      <SelectPrimitive.Trigger
        id={id}
        className={[
          "ui-select-trigger",
          size === "sm" ? "ui-select-sm" : "",
          tone === "dark" ? "ui-select-dark" : "",
          className ?? "",
        ].filter(Boolean).join(" ")}
        {...aria}
      >
        <span className="ui-select-value">
          {icon ?? selected?.icon ? <span className="ui-select-lead" aria-hidden="true">{icon ?? selected?.icon}</span> : null}
          <SelectPrimitive.Value placeholder={placeholderOption?.label ?? placeholder ?? "Choose an option"} />
        </span>
        <SelectPrimitive.Icon asChild><ChevronDown className="ui-select-chevron" size={16} aria-hidden="true" /></SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      {usesHiddenInput && name ? <input type="hidden" name={name} value={currentValue} disabled={disabled} form={form} /> : null}
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content className="ui-select-content" position="popper" sideOffset={6} collisionPadding={12} data-tone={tone}>
          <SelectPrimitive.ScrollUpButton className="ui-select-scroll"><ChevronUp size={15} aria-hidden="true" /></SelectPrimitive.ScrollUpButton>
          <SelectPrimitive.Viewport className="ui-select-viewport">
            {groups
              ? groups.map((group, index) => (
                <SelectPrimitive.Group key={group.label}>
                  {index > 0 ? <SelectPrimitive.Separator className="ui-select-separator" /> : null}
                  <SelectPrimitive.Label className="ui-select-group-label">{group.label}</SelectPrimitive.Label>
                  {group.options.filter(visible).map(renderOption)}
                </SelectPrimitive.Group>
              ))
              : options.filter(visible).map(renderOption)}
          </SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton className="ui-select-scroll"><ChevronDown size={15} aria-hidden="true" /></SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
