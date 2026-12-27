import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { formatDay, fromDayKey } from '../lib/dates';
import { colors } from '../theme';
import { firstOfMonth, MonthGrid } from './MonthGrid';
import { Sheet } from './Sheet';
import { styles as ui } from './ui';

/** A date input that opens a month grid, so no date has to be typed. */
export function DateField({
  label,
  value,
  onChange,
  minDate,
}: {
  label: string;
  value: string | null;
  onChange: (dayKey: string) => void;
  /** Days before this one cannot be picked. */
  minDate?: string;
}) {
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => firstOfMonth(value ? fromDayKey(value) : new Date()));

  return (
    <View style={ui.field}>
      <Text style={ui.label}>{label}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value ?? 'not set'}`}
        onPress={() => setOpen(true)}
        style={[ui.input, { justifyContent: 'center' }]}
      >
        <Text style={{ fontSize: 15, color: value ? colors.text : colors.textMuted }}>
          {value
            ? formatDay(fromDayKey(value), {
                weekday: 'short',
                month: 'short',
                day: 'numeric',
                year: 'numeric',
              })
            : 'Choose a date'}
        </Text>
      </Pressable>
      {open && (
        <Sheet onClose={() => setOpen(false)}>
          <MonthGrid
            month={month}
            onMonthChange={setMonth}
            selected={value}
            isDisabled={minDate ? (key) => key < minDate : undefined}
            onSelect={(key) => {
              onChange(key);
              setOpen(false);
            }}
          />
        </Sheet>
      )}
    </View>
  );
}
