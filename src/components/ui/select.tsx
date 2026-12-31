import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";

export interface SelectProps {
  value: string;
  onValueChange: (value: string) => void;
  options: { value: string; label: string }[];
  placeholder?: string;
  id?: string;
}
export function Select({ value, onValueChange, options, placeholder = "Choose an option", id }: SelectProps) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger id={id} className="flex min-h-11 w-full items-center justify-between gap-3 rounded-sm border border-line bg-surface px-3 text-sm text-foreground">
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon><ChevronDown size={16} /></SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content position="popper" sideOffset={5} className="z-50 min-w-[var(--radix-select-trigger-width)] rounded-md border border-line bg-surface text-foreground shadow-lg">
          <SelectPrimitive.ScrollUpButton className="flex justify-center"><ChevronUp size={16} /></SelectPrimitive.ScrollUpButton>
          <SelectPrimitive.Viewport className="p-1">
            {options.map((option) => (
              <SelectPrimitive.Item key={option.value} value={option.value} className="relative flex cursor-pointer items-center rounded-sm py-2 pl-8 pr-3 text-sm outline-none data-[highlighted]:bg-line/40">
                <SelectPrimitive.ItemIndicator className="absolute left-2"><Check size={15} /></SelectPrimitive.ItemIndicator>
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
          <SelectPrimitive.ScrollDownButton className="flex justify-center"><ChevronDown size={16} /></SelectPrimitive.ScrollDownButton>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
