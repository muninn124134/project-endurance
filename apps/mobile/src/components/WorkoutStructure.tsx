import type { WorkoutItem, WorkoutTarget } from '@endurance/shared';
import { StyleSheet, Text, View } from 'react-native';
import { colors, INTENSITY_COLORS, INTENSITY_LABELS } from '../theme';
import { Pill } from './ui';

const formatTarget = (target: WorkoutTarget) => {
  if (target.type === 'DISTANCE') {
    return target.meters >= 1000
      ? `${+(target.meters / 1000).toFixed(2)} km`
      : `${target.meters} m`;
  }
  const hours = Math.floor(target.minutes / 60);
  const minutes = target.minutes % 60;
  return hours ? `${hours} h${minutes ? ` ${minutes} min` : ''}` : `${minutes} min`;
};

/** The ordered steps and (nested) loops of a workout, read-only. */
export function WorkoutStructure({ items }: { items: WorkoutItem[] }) {
  return (
    <View style={{ gap: 6 }}>
      {items.map((item, i) =>
        item.kind === 'STEP' ? (
          <View key={i} style={styles.step}>
            <Pill label={INTENSITY_LABELS[item.intensity]} {...INTENSITY_COLORS[item.intensity]} />
            <Text style={styles.target}>{formatTarget(item.target)}</Text>
            {item.label ? <Text style={styles.label}>· {item.label}</Text> : null}
          </View>
        ) : (
          <View key={i} style={styles.loop}>
            <Text style={styles.loopTitle}>
              Repeat ×{item.repeat}
              {item.label ? ` · ${item.label}` : ''}
            </Text>
            <WorkoutStructure items={item.items} />
          </View>
        ),
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    backgroundColor: colors.surface,
  },
  target: { fontSize: 15, fontWeight: '600', color: colors.text },
  label: { fontSize: 14, color: colors.textMuted },
  loop: {
    borderWidth: 1,
    borderColor: '#6ee7b7',
    backgroundColor: colors.primarySoft,
    borderRadius: 10,
    padding: 8,
    gap: 6,
  },
  loopTitle: { fontSize: 13, fontWeight: '600', color: colors.primaryText },
});
