import { Redirect } from 'expo-router';

// The old "All trainers" page is now the Owner centre's People list, filtered to trainers. A link to
// /admin (an older build's Home or Settings) lands there.
export default function Admin() {
  return <Redirect href="/owner/people?filter=trainers" />;
}
