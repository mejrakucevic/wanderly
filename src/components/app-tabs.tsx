import { Tabs } from 'expo-router';

import { TabBar } from '@/components/navigation/tab-bar';
import { UpdatesWatcher } from '@/components/updates-watcher';
import { useTheme } from '@/hooks/use-theme';

export default function AppTabs() {
  const theme = useTheme();
  return (
    <>
    <UpdatesWatcher />
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: theme.background } }}>
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="explore" options={{ title: 'Explore' }} />
      <Tabs.Screen name="trips" options={{ title: 'Trips' }} />
      {/* Your passport, friends and settings. */}
      <Tabs.Screen name="passport" options={{ title: 'Profile' }} />
    </Tabs>
    </>
  );
}
