import { withAssistant } from '../../../features/assistant/Assistant';
import { Stack, useLocalSearchParams } from "expo-router";

import DonationFlowScreen from "../../../features/contributions/DonationFlowScreen";

function Screen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <>
      {/* Ẩn header mặc định của Expo Router */}
      <Stack.Screen
        options={{
          headerShown: false,
        }}
      />

      <DonationFlowScreen key={id} />
    </>
  );
}
export default withAssistant(Screen);

