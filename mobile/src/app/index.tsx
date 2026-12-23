import { Redirect } from 'expo-router';
import { useSession } from '@/session';

export default function Index() {
  const { state } = useSession();
  return <Redirect href={state === 'in' ? '/home' : '/start'} />;
}
