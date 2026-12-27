import {
  WORKOUT_INTENSITIES,
  WORKOUT_MAX_DEPTH,
  type WorkoutItem,
  type WorkoutStep,
} from '@endurance/shared';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { colors, INTENSITY_COLORS, INTENSITY_LABELS } from '../theme';

const newStep = (): WorkoutStep => ({
  kind: 'STEP',
  intensity: 'EASY',
  target: { type: 'DURATION', minutes: 10 },
});

/** The step's amount in the unit shown: minutes, or kilometres for a distance. */
const amountOf = (step: WorkoutStep) =>
  step.target.type === 'DURATION' ? step.target.minutes : step.target.meters / 1000;

function StepRow({
  step,
  onChange,
  onRemove,
}: {
  step: WorkoutStep;
  onChange: (step: WorkoutStep) => void;
  onRemove: () => void;
}) {
  const isDistance = step.target.type === 'DISTANCE';
  const amount = amountOf(step);
  // The typed text is kept next to the amount it stands for. Rows are keyed by position, so
  // after a removal a row can receive another step: then the text is reset from the step.
  const [edit, setEdit] = useState({ text: String(amount), amount });
  if (edit.amount !== amount) setEdit({ text: String(amount), amount });
  const text = edit.text;

  const setAmount = (raw: string, distance = isDistance) => {
    const value = Number(raw.replace(',', '.'));
    if (!(value > 0)) {
      // Keep the last valid amount while the user is typing.
      setEdit({ text: raw, amount });
      return;
    }
    const target: WorkoutStep['target'] = distance
      ? { type: 'DISTANCE', meters: Math.round(value * 1000) }
      : { type: 'DURATION', minutes: Math.max(1, Math.round(value)) };
    setEdit({
      text: raw,
      amount: target.type === 'DISTANCE' ? target.meters / 1000 : target.minutes,
    });
    onChange({ ...step, target });
  };

  return (
    <View style={styles.step}>
      <View style={styles.row}>
        {WORKOUT_INTENSITIES.map((intensity) => {
          const active = step.intensity === intensity;
          return (
            <Pressable
              key={intensity}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => onChange({ ...step, intensity })}
              style={[
                styles.chip,
                active && {
                  backgroundColor: INTENSITY_COLORS[intensity].bg,
                  borderColor: 'transparent',
                },
              ]}
            >
              <Text
                style={{
                  fontSize: 13,
                  color: active ? INTENSITY_COLORS[intensity].text : colors.textMuted,
                }}
              >
                {INTENSITY_LABELS[intensity]}
              </Text>
            </Pressable>
          );
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Remove step"
          onPress={onRemove}
          style={styles.remove}
        >
          <Text style={{ color: colors.danger, fontSize: 16 }}>✕</Text>
        </Pressable>
      </View>
      <View style={styles.row}>
        <TextInput
          accessibilityLabel={isDistance ? 'Distance in kilometres' : 'Duration in minutes'}
          value={text}
          onChangeText={(raw) => setAmount(raw)}
          keyboardType="decimal-pad"
          style={[styles.input, { width: 64, textAlign: 'center' }]}
        />
        {(['min', 'km'] as const).map((unit) => {
          const active = (unit === 'km') === isDistance;
          return (
            <Pressable
              key={unit}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              onPress={() => setAmount(text, unit === 'km')}
              style={[styles.chip, active && styles.chipActive]}
            >
              <Text style={{ fontSize: 13, color: active ? colors.primaryText : colors.textMuted }}>
                {unit}
              </Text>
            </Pressable>
          );
        })}
        <TextInput
          accessibilityLabel="Step label (optional)"
          value={step.label ?? ''}
          onChangeText={(label) => onChange({ ...step, label: label || undefined })}
          placeholder="Label"
          placeholderTextColor={colors.textMuted}
          style={[styles.input, { flex: 1, minWidth: 0 }]}
        />
      </View>
    </View>
  );
}

/** Edits an ordered list of steps and loops; a loop holds another list (recursive). */
export function StructureEditor({
  items,
  onChange,
  depth = 1,
}: {
  items: WorkoutItem[];
  onChange: (items: WorkoutItem[]) => void;
  depth?: number;
}) {
  const replace = (index: number, item: WorkoutItem) =>
    onChange(items.map((current, i) => (i === index ? item : current)));
  const remove = (index: number) => onChange(items.filter((_, i) => i !== index));

  return (
    <View style={{ gap: 8 }}>
      {items.map((item, i) =>
        item.kind === 'STEP' ? (
          <StepRow
            key={i}
            step={item}
            onChange={(step) => replace(i, step)}
            onRemove={() => remove(i)}
          />
        ) : (
          <View key={i} style={styles.loop}>
            <View style={styles.row}>
              <Text style={styles.loopTitle}>Repeat</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Fewer repeats"
                onPress={() => replace(i, { ...item, repeat: Math.max(2, item.repeat - 1) })}
                style={styles.stepper}
              >
                <Text style={styles.stepperText}>−</Text>
              </Pressable>
              <Text style={styles.loopTitle}>×{item.repeat}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="More repeats"
                onPress={() => replace(i, { ...item, repeat: Math.min(100, item.repeat + 1) })}
                style={styles.stepper}
              >
                <Text style={styles.stepperText}>+</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove loop"
                onPress={() => remove(i)}
                style={styles.remove}
              >
                <Text style={{ color: colors.danger, fontSize: 16 }}>✕</Text>
              </Pressable>
            </View>
            <StructureEditor
              items={item.items}
              depth={depth + 1}
              // A loop needs at least one item: removing the last one removes the loop.
              onChange={(inner) =>
                inner.length ? replace(i, { ...item, items: inner }) : remove(i)
              }
            />
          </View>
        ),
      )}
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          onPress={() => onChange([...items, newStep()])}
          style={styles.add}
        >
          <Text style={styles.addText}>+ Step</Text>
        </Pressable>
        {depth < WORKOUT_MAX_DEPTH && (
          <Pressable
            accessibilityRole="button"
            onPress={() => onChange([...items, { kind: 'LOOP', repeat: 2, items: [newStep()] }])}
            style={styles.add}
          >
            <Text style={styles.addText}>+ Loop</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  step: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    padding: 8,
    gap: 8,
    backgroundColor: colors.surface,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chip: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    justifyContent: 'center',
  },
  chipActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  remove: {
    marginLeft: 'auto',
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  input: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: 8,
    paddingHorizontal: 8,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.surface,
  },
  loop: {
    borderWidth: 1,
    borderColor: '#6ee7b7',
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    padding: 8,
    gap: 8,
  },
  loopTitle: { fontSize: 14, fontWeight: '600', color: colors.primaryText },
  stepper: {
    width: 36,
    height: 36,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  stepperText: { fontSize: 18, color: colors.text },
  add: {
    flex: 1,
    minHeight: 40,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addText: { fontSize: 14, color: colors.textMuted },
});
