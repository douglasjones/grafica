import React from 'react';

type SelectOption = {
  label: string;
  value: string;
};

type SelectProps = {
  label?: string;
  hideLabel?: boolean;
  value: string;
  onChange: React.ChangeEventHandler<HTMLSelectElement>;
  options: SelectOption[];
  containerClassName?: string;
};

export default function Select({
  label,
  hideLabel = false,
  value,
  onChange,
  options,
  containerClassName = '',
}: SelectProps) {
  return (
    <div className={containerClassName}>
      {label && !hideLabel ? <label>{label}</label> : null}
      <select className="form-select" value={value} onChange={onChange}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}
