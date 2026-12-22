import type { ComponentType } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { RecoveryScreen } from '../../components/RecoveryScreen';
import type { SectionId } from './content';
import HowItWorksScreen from './HowItWorksScreen';
import ImpactScreen from './ImpactScreen';
import IntroductionScreen from './IntroductionScreen';
import MissionScreen from './MissionScreen';
import OrganizationsScreen from './OrganizationsScreen';
import ParticipationEditorial from './ParticipationEditorial';
import StoriesScreen from './StoriesScreen';
import TransparencyScreen from './TransparencyScreen';

const screens: Record<SectionId, ComponentType> = {
  introduction: IntroductionScreen,
  mission: MissionScreen,
  'how-it-works': HowItWorksScreen,
  organizations: OrganizationsScreen,
  impact: ImpactScreen,
  transparency: TransparencyScreen,
  join: () => <ParticipationEditorial kind="join" />,
  stories: StoriesScreen,
  standards: () => <ParticipationEditorial kind="standards" />,
};

export default function AboutDetailScreen() {
  const { section } = useLocalSearchParams<{ section: string }>();
  const Screen = Object.hasOwn(screens, section) ? screens[section as SectionId] : RecoveryScreen;
  return <Screen />;
}
