import { View } from 'react-native';
import { Loading } from '@/ui/kit';

/** Only passed through: the root layout sends everyone on to Home, or to the front door. */
export default function Index() { return <View style={{ flex: 1 }}><Loading /></View>; }
