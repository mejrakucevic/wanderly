import { router } from 'expo-router';
import { useState } from 'react';

import { ThemedText } from '@/components/themed-text';
import { FormSheet } from '@/components/ui/form-sheet';
import { TextField } from '@/components/ui/text-field';
import { parseInviteToken } from '@/utils/invites';

/** For invite links that arrived somewhere they don't open the app: paste the link here. */
export default function JoinTripScreen() {
  const [link, setLink] = useState('');
  const [error, setError] = useState<string | null>(null);

  function next() {
    const token = parseInviteToken(link);
    if (!token) {
      setError('Paste the whole invite link you received.');
      return;
    }
    router.replace({ pathname: '/invite/[token]', params: { token } });
  }

  return (
    <FormSheet title="Join a trip" saveLabel="Next" onSave={next}>
      <ThemedText themeColor="textSecondary">Got an invite link from a friend? Paste it here to see the trip and join it.</ThemedText>
      <TextField
        label="Invite link"
        value={link}
        onChangeText={(text) => { setLink(text); setError(null); }}
        placeholder="wanderly://invite/…"
        autoCapitalize="none"
        autoCorrect={false}
        error={error}
        returnKeyType="go"
        onSubmitEditing={next}
      />
    </FormSheet>
  );
}
