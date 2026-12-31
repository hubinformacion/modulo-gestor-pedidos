type ThreadState = {
  emailHeadersVerified: boolean;
  emailThreadId: string | null;
  emailRfcMessageId: string | null;
  emailSubjectHeader: string | null;
};

// Without verified headers a reply cannot join the buyer's conversation. The
// notice then starts a new one instead of being lost.
export function canReplyInThread(state: ThreadState): boolean {
  return Boolean(
    state.emailHeadersVerified && state.emailThreadId && state.emailRfcMessageId && state.emailSubjectHeader,
  );
}
