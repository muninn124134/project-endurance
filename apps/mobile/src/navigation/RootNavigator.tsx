import type { LinkedPerson, Workout, WorkoutTemplate } from '@endurance/shared';
import { Ionicons } from '@expo/vector-icons';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { ActivityIndicator, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../auth/AuthContext';
import { AthletesScreen } from '../screens/AthletesScreen';
import { AthleteCalendarScreen, CalendarScreen } from '../screens/CalendarScreen';
import { ChangePasswordScreen } from '../screens/ChangePasswordScreen';
import { CompleteWorkoutScreen } from '../screens/CompleteWorkoutScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { MetricsScreen } from '../screens/MetricsScreen';
import { OnboardingScreen } from '../screens/OnboardingScreen';
import { PlanScreen } from '../screens/PlanScreen';
import { RegisterScreen } from '../screens/RegisterScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { TemplateEditorScreen, TemplatesScreen } from '../screens/TemplatesScreen';
import { WorkoutDetailScreen } from '../screens/WorkoutDetailScreen';
import { WorkoutEditorScreen } from '../screens/WorkoutEditorScreen';
import { colors } from '../theme';

export type AuthStackParams = { Login: undefined; Register: undefined };
export type OnboardingStackParams = { Onboarding: undefined };
export type TabParams = {
  Calendar: undefined;
  Plan: undefined;
  Athletes: undefined;
  Metrics: undefined;
  Settings: undefined;
};
export type AppStackParams = {
  Tabs: undefined;
  /** `athleteId` is set when a coach is looking at one of their athletes. */
  WorkoutDetail: { workout: Workout; athleteId?: string };
  CompleteWorkout: { workout: Workout };
  /** With `workout` it edits; otherwise it creates one on `date`. */
  WorkoutEditor: { workout?: Workout; date?: string; athleteId?: string };
  AthleteCalendar: { athlete: LinkedPerson };
  Templates: undefined;
  TemplateEditor: { template?: WorkoutTemplate };
  ChangePassword: undefined;
};

const AuthStack = createNativeStackNavigator<AuthStackParams>();
const OnboardingStack = createNativeStackNavigator<OnboardingStackParams>();
const AppStack = createNativeStackNavigator<AppStackParams>();
const Tab = createBottomTabNavigator<TabParams>();

const TAB_ICONS: Record<keyof TabParams, keyof typeof Ionicons.glyphMap> = {
  Calendar: 'calendar-outline',
  Plan: 'sparkles-outline',
  Athletes: 'people-outline',
  Metrics: 'bar-chart-outline',
  Settings: 'settings-outline',
};

function Tabs() {
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        // The default bar is too short for an icon plus a label: the label was cut off at the
        // bottom. The height keeps the device's bottom inset (home indicator) on top of it.
        tabBarLabelStyle: { fontSize: 11, lineHeight: 14 },
        tabBarStyle: {
          height: 58 + insets.bottom,
          paddingTop: 4,
          paddingBottom: insets.bottom + 4,
        },
        tabBarIcon: ({ color, size }) => (
          <Ionicons name={TAB_ICONS[route.name]} color={color} size={size} />
        ),
      })}
    >
      <Tab.Screen name="Calendar" component={CalendarScreen} />
      {/* The API refuses plans to coach-only accounts, so they do not get the tab. */}
      {user?.roles.includes('ATHLETE') ? (
        <Tab.Screen name="Plan" component={PlanScreen} options={{ title: 'AI Plan' }} />
      ) : null}
      {user?.roles.includes('COACH') ? (
        <Tab.Screen name="Athletes" component={AthletesScreen} />
      ) : null}
      <Tab.Screen name="Metrics" component={MetricsScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

/**
 * The route guard: which screens exist depends on the session, so a signed-out user cannot
 * navigate to an app screen and an account with pending onboarding sees only that.
 */
export function RootNavigator() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} accessibilityLabel="Loading" />
      </View>
    );
  }

  return (
    <NavigationContainer>
      {!user ? (
        <AuthStack.Navigator>
          <AuthStack.Screen name="Login" component={LoginScreen} options={{ headerShown: false }} />
          <AuthStack.Screen
            name="Register"
            component={RegisterScreen}
            options={{ title: 'Create account' }}
          />
        </AuthStack.Navigator>
      ) : !user.onboardingComplete ? (
        <OnboardingStack.Navigator screenOptions={{ headerShown: false }}>
          <OnboardingStack.Screen name="Onboarding" component={OnboardingScreen} />
        </OnboardingStack.Navigator>
      ) : (
        <AppStack.Navigator screenOptions={{ headerBackTitle: 'Back' }}>
          <AppStack.Screen name="Tabs" component={Tabs} options={{ headerShown: false }} />
          <AppStack.Screen
            name="WorkoutDetail"
            component={WorkoutDetailScreen}
            options={{ title: 'Workout' }}
          />
          <AppStack.Screen
            name="CompleteWorkout"
            component={CompleteWorkoutScreen}
            options={{ title: 'Complete workout' }}
          />
          <AppStack.Screen
            name="AthleteCalendar"
            component={AthleteCalendarScreen}
            options={({ route }) => ({ title: route.params.athlete.name })}
          />
          <AppStack.Screen
            name="Templates"
            component={TemplatesScreen}
            options={{ title: 'Workout templates' }}
          />
          <AppStack.Screen
            name="TemplateEditor"
            component={TemplateEditorScreen}
            options={({ route }) => ({
              title: route.params.template ? 'Edit template' : 'New template',
            })}
          />
          <AppStack.Screen
            name="ChangePassword"
            component={ChangePasswordScreen}
            options={{ title: 'Change password' }}
          />
          <AppStack.Screen
            name="WorkoutEditor"
            component={WorkoutEditorScreen}
            options={({ route }) => ({
              title: route.params.workout ? 'Edit workout' : 'New workout',
            })}
          />
        </AppStack.Navigator>
      )}
    </NavigationContainer>
  );
}
