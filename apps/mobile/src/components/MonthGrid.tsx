import { Pressable, StyleSheet, Text, View } from 'react-native';
import { formatDay, toDayKey } from '../lib/dates';
import { colors } from '../theme';

const WEEKDAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export const firstOfMonth = (date: Date) => new Date(date.getFullYear(), date.getMonth(), 1);
const addMonths = (date: Date, months: number) =>
  new Date(date.getFullYear(), date.getMonth() + months, 1);

/**
 * A month of tappable days, weeks starting on Monday. `marks` returns the dot colors of a
 * day (a plan's workouts); `isDisabled` greys out days that cannot be picked.
 */
export function MonthGrid({
  month,
  onMonthChange,
  selected,
  onSelect,
  marks,
  isDisabled,
}: {
  month: Date;
  onMonthChange: (month: Date) => void;
  selected?: string | null;
  onSelect: (dayKey: string) => void;
  marks?: (dayKey: string) => string[];
  isDisabled?: (dayKey: string) => boolean;
}) {
  const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const leadingBlanks = (month.getDay() + 6) % 7;
  const cells: (number | null)[] = [
    ...Array.from({ length: leadingBlanks }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];

  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.title}>{formatDay(month, { month: 'long', year: 'numeric' })}</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous month"
            onPress={() => onMonthChange(addMonths(month, -1))}
            style={styles.nav}
          >
            <Text style={styles.navText}>‹</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next month"
            onPress={() => onMonthChange(addMonths(month, 1))}
            style={styles.nav}
          >
            <Text style={styles.navText}>›</Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.grid}>
        {WEEKDAY_LETTERS.map((letter, i) => (
          <Text key={i} style={[styles.cell, styles.weekday]}>
            {letter}
          </Text>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <View key={`b${i}`} style={styles.cell} />;
          const date = new Date(month.getFullYear(), month.getMonth(), day);
          const key = toDayKey(date);
          const active = key === selected;
          const disabled = isDisabled?.(key) ?? false;
          return (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={formatDay(date, {
                weekday: 'long',
                month: 'long',
                day: 'numeric',
              })}
              accessibilityState={{ selected: active, disabled }}
              disabled={disabled}
              onPress={() => onSelect(key)}
              style={[styles.cell, styles.day, active && styles.dayActive]}
            >
              <Text
                style={[
                  styles.dayText,
                  active && { color: colors.primaryText, fontWeight: '700' },
                  disabled && { color: colors.borderStrong },
                ]}
              >
                {day}
              </Text>
              <View style={styles.dots}>
                {(marks?.(key) ?? []).slice(0, 3).map((color, j) => (
                  <View key={j} style={[styles.dot, { backgroundColor: color }]} />
                ))}
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  title: { fontSize: 16, fontWeight: '600', color: colors.text },
  nav: {
    width: 44,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  navText: { fontSize: 20, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center' },
  weekday: { fontSize: 12, color: colors.textMuted, textAlign: 'center', paddingVertical: 4 },
  day: { minHeight: 44, justifyContent: 'center', borderRadius: 10 },
  dayActive: { backgroundColor: colors.primarySoft },
  dayText: { fontSize: 15, color: colors.text },
  dots: { flexDirection: 'row', gap: 2, height: 6, marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3 },
});
