import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { DashboardLayout } from '@/components/layout/DashboardLayout';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { MessageSquare, Plus, Search, UsersRound, ArrowLeft, Settings2, Trash2, Lock, LockOpen } from 'lucide-react';
import { useConversations, useMessages } from '@/hooks/useMessages';
import { useTypingPresence } from '@/hooks/useTypingPresence';
import { ConversationList } from '@/components/messages/ConversationList';
import { MessageThread } from '@/components/messages/MessageThread';
import { TypingIndicator } from '@/components/messages/TypingIndicator';
import { MessageInput } from '@/components/messages/MessageInput';
import { ChatCallControls } from '@/components/messages/ChatCallControls';
import { GroupCallControls } from '@/components/messages/GroupCallControls';
import { CallHistoryPanel } from '@/components/messages/CallHistoryPanel';
import { NewConversationDialog } from '@/components/messages/NewConversationDialog';
import { GroupManagementDialog } from '@/components/messages/GroupManagementDialog';
import { ForwardMessageDialog } from '@/components/messages/ForwardMessageDialog';
import { ConfirmActionDialog } from '@/components/messages/ConfirmActionDialog';
import { chatApi } from '@/api/service/chatApi';
import { UserAvatar } from '@/components/profile/UserAvatar';
import { LastSeen } from '@/components/presence/LastSeen';
import { useAuth } from '@/contexts/AuthContext';
import { encryptionSupported } from '@/services/chatE2EE';
import { LinkedDevices } from '@/components/messages/LinkedDevices';
import type { Conversation, Message, NewConversationData } from '@/types/message';
import { useToast } from '@/hooks/use-toast';

export default function Messages() {
  const { toast } = useToast();
  const { user } = useAuth();
  const location = useLocation();
  const {
    conversations, isLoading: loadingConversations, error: conversationsError, encryptionError,encryptionReady,refreshIdentity,
    createConversation, markAsRead, refreshConversations,
  } = useConversations();

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [selectedSnapshot, setSelectedSnapshot] = useState<Conversation | null>(null);
  const [showNewDialog, setShowNewDialog] = useState(false);
  const [showGroupDialog, setShowGroupDialog] = useState(false);
  const [forwardCandidate, setForwardCandidate] = useState<Message | null>(null);
  const [showMobileList, setShowMobileList] = useState(true);
  const [confirmDeleteChat, setConfirmDeleteChat] = useState(false);
  const [sidebarTab, setSidebarTab] = useState<'chats' | 'groups' | 'calls'>('chats');

  const selectedConversation = selectedSnapshot?.id === selectedId
    ? selectedSnapshot : conversations.find(item => item.id === selectedId) ?? null;
  const directPartner = selectedConversation?.type === 'DIRECT'
    ? selectedConversation.members.find(member => member.userId !== Number(user?.id))
    : undefined;
  const onlineCount = selectedConversation?.members.filter(member => member.online).length ?? 0;
  const {
    messages, isLoading: loadingMessages, error: messagesError,
    sendMessage, uploadAttachment, forwardMessage, deleteMessage,
  } = useMessages(selectedId, !!selectedConversation?.e2eeEnabled);

  useEffect(() => {
    if (selectedId == null) return;
    const updated = conversations.find(item => item.id === selectedId);
    if (updated) setSelectedSnapshot(updated);
    else if (!loadingConversations && !conversationsError) {
      setSelectedSnapshot(null);
      setSelectedId(null);
      setShowMobileList(true);
      setShowGroupDialog(false);
    }
  }, [conversations, selectedId, loadingConversations, conversationsError]);

  useEffect(() => {
    const value = new URLSearchParams(location.search).get('conversation');
    const id = value ? Number(value) : NaN;
    if (!Number.isSafeInteger(id) || id <= 0 || !conversations.length) return;
    const found = conversations.find(c => c.id === id);
    if (found) {
      setSelectedId(id);
      setSelectedSnapshot(found);
      setShowMobileList(false);
      if (found.unreadCount > 0) void markAsRead(id).catch(() => {});
    }
  }, [location.search, conversations.length]);

  const deleteChatForMe = async () => {
    if (!selectedConversation) return;
    await chatApi.deleteConversation(selectedConversation.id);
    setSelectedId(null);
    setSelectedSnapshot(null);
    setShowGroupDialog(false);
    setShowMobileList(true);
    await refreshConversations();
    toast({ title: 'Conversation deleted from your inbox',
      description: 'Other participants still have their own copies.' });
  };

  const filteredConversations = conversations.filter(conv => {
    if (sidebarTab === 'chats' && conv.type !== 'DIRECT') return false;
    if (sidebarTab === 'groups' && conv.type !== 'GROUP') return false;
    const query = search.toLowerCase().trim();
    return conv.title.toLowerCase().includes(query) ||
      conv.members.some(member => member.name.toLowerCase().includes(query)) ||
      (conv.lastMessage?.content.toLowerCase().includes(query) ?? false);
  });
  const directUnread = conversations.filter(conv => conv.type === 'DIRECT').reduce((sum, conv) => sum + conv.unreadCount, 0);
  const groupUnread = conversations.filter(conv => conv.type === 'GROUP').reduce((sum, conv) => sum + conv.unreadCount, 0);

  const select = (conversation: Conversation) => {
    setSelectedId(conversation.id);
    setSelectedSnapshot(conversation);
    setShowMobileList(false);
    setSidebarTab(conversation.type === 'GROUP' ? 'groups' : 'chats');
    if (conversation.unreadCount > 0) {
      void markAsRead(conversation.id).catch(() => {
        // The next server refresh will retain any real unread count.
      });
    }
  };

  const send = async (content: string) => {
    try {
      await sendMessage(content);
      void refreshConversations();
    } catch (error) {
      toast({
        title: 'Could not send message',
        description: error instanceof Error ? error.message : 'Try again.',
        variant: 'destructive',
      });
      throw error;
    }
  };

  const uploadFile = async (file: File, caption: string) => {
    try {
      await uploadAttachment(file, caption);
      void refreshConversations();
    } catch (error) {
      toast({ title: 'Could not upload attachment',
        description: error instanceof Error ? error.message : 'Try again.',
        variant: 'destructive' });
      throw error;
    }
  };

  const forward = async (message: Message, destinationId: number) => {
    const destination = conversations.find(c => c.id === destinationId);
    if (!destination) throw new Error('Destination conversation no longer available');
    await forwardMessage(message, destinationId, !!destination.e2eeEnabled);
    await refreshConversations();
    toast({ title: 'Message forwarded', description: 'Sent to the selected conversation.' });
  };

  const removeMessage = async (message: Message) => {
    // Confirmation dialog owns error display and stays open on failed deletion.
    await deleteMessage(message.id);
    void refreshConversations();
  };

  const create = async (data: NewConversationData) => {
    const conversation = await createConversation(data);
    setSelectedId(conversation.id);
    setSelectedSnapshot(conversation);
    setShowMobileList(false);
    setSidebarTab(data.type === 'GROUP' ? 'groups' : 'chats');
    toast({ title: data.type === 'GROUP' ? 'Group created' : 'Conversation opened' });
    return conversation;
  };

  const updateGroup = (conversation: Conversation) => {
    setSelectedSnapshot(conversation);
    void refreshConversations();
  };

  const leaveGroup = () => {
    setSelectedId(null);
    setSelectedSnapshot(null);
    setShowMobileList(true);
    setShowGroupDialog(false);
    void refreshConversations();
  };

  const enableEncryption = async () => {
    if (!selectedConversation) return;
    try {
      const updated = await chatApi.enableE2EE(selectedConversation.id);
      setSelectedSnapshot(updated);
      await refreshConversations();
      toast({ title: 'Encryption enabled', description:
        'New messages are now encrypted on participants’ devices. Earlier messages remain unencrypted.' });
    } catch (error) {
      toast({ title: 'Cannot enable encryption',
        description: error instanceof Error ? error.message : 'Try again.',
        variant: 'destructive' });
    }
  };

  const canSend = (!selectedConversation?.e2eeEnabled || encryptionSupported()&&encryptionReady) &&
    (!selectedConversation ||
    selectedConversation.type === 'DIRECT' ||
    !selectedConversation.adminsOnlySend ||
    selectedConversation.currentUserAdmin);

  const { typingUsers, updateTyping } = useTypingPresence(selectedId, canSend);

  return (
    <DashboardLayout
      title="Messages"
      breadcrumbs={[{ label: 'Dashboard', href: '/dashboard' }, { label: 'Messages' }]}
    >
      {encryptionError && (
        <p role="alert" className="mb-3 rounded-lg border border-amber-500/40 bg-amber-500/5 p-3 text-sm">
          <Lock className="mr-2 inline-block h-4 w-4" />
          {encryptionError}
        </p>
      )}
      <div className="mb-2 flex flex-wrap justify-end gap-2">
        {user&&<LinkedDevices key={user.id} userId={Number(user.id)} onChanged={refreshIdentity}/> }
        <ChatCallControls conversation={selectedConversation}
          conversations={conversations} onSelectConversation={select} />
        <GroupCallControls conversation={selectedConversation}
          conversations={conversations} onSelectConversation={select} />
      </div>
      <div className="flex h-[calc(100dvh-11rem)] min-h-[29rem] gap-3 lg:gap-5">
        {/* Conversation navigation on desktop; replaces thread on narrow phones. */}
        <Card className={`min-h-0 w-full flex-col overflow-hidden lg:flex lg:w-[340px] lg:shrink-0 ${!showMobileList ? 'hidden' : 'flex'}`}>
          <CardHeader className="shrink-0 border-b p-3 sm:p-4">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-lg">Messages</CardTitle>
              {sidebarTab !== 'calls' && <Button type="button" size="icon" variant="outline"
                title={sidebarTab === 'groups' ? 'Create group' : 'Start a new chat'}
                aria-label={sidebarTab === 'groups' ? 'Create group' : 'Start a new chat'}
                onClick={() => setShowNewDialog(true)}>
                <Plus className="h-5 w-5" />
              </Button>}
            </div>
            <Tabs value={sidebarTab} onValueChange={value => setSidebarTab(value as 'chats' | 'groups' | 'calls')}>
              <TabsList className="grid h-10 w-full grid-cols-3 gap-1 p-1" aria-label="Message sections">
                <TabsTrigger value="chats" className="min-w-0 gap-1 px-1 text-xs sm:text-sm">
                  Chats {directUnread > 0 && <Badge variant="secondary" className="px-1 text-[10px]">{directUnread > 99 ? '99+' : directUnread}</Badge>}
                </TabsTrigger>
                <TabsTrigger value="groups" className="min-w-0 gap-1 px-1 text-xs sm:text-sm">
                  Groups {groupUnread > 0 && <Badge variant="secondary" className="px-1 text-[10px]">{groupUnread > 99 ? '99+' : groupUnread}</Badge>}
                </TabsTrigger>
                <TabsTrigger value="calls" className="min-w-0 px-1 text-xs sm:text-sm">Calls</TabsTrigger>
              </TabsList>
            </Tabs>
            {sidebarTab !== 'calls' && <div className="relative">
              <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
              <Input value={search} onChange={event => setSearch(event.target.value)}
                placeholder={sidebarTab === 'groups' ? 'Search groups…' : 'Search chats…'}
                aria-label={sidebarTab === 'groups' ? 'Search groups' : 'Search chats'} className="pl-9" />
            </div>}
          </CardHeader>
          <CardContent className="min-h-0 flex-1 overflow-hidden p-0">
            {sidebarTab === 'calls' ? (
              <div className="h-full min-h-0 overflow-y-auto overscroll-contain p-3">
                <CallHistoryPanel conversations={conversations}
                  compact onOpenConversation={conversation => select(conversation)} />
              </div>
            ) : (
              <>
                {conversationsError && (
                  <p role="alert" className="border-b p-3 text-xs text-destructive">{conversationsError}</p>
                )}
                {loadingConversations ? (
                  <p className="p-4 text-sm text-muted-foreground">Loading conversations…</p>
                ) : filteredConversations.length ? (
                  <ConversationList
                    conversations={filteredConversations}
                    selectedId={selectedId}
                    onSelect={select}
                  />
                ) : (
                  <div className="flex flex-col items-center gap-3 px-4 py-12 text-center">
                    {sidebarTab === 'groups'
                      ? <UsersRound className="h-10 w-10 text-muted-foreground" />
                      : <MessageSquare className="h-10 w-10 text-muted-foreground" />}
                    <p className="text-sm text-muted-foreground">
                      {search ? 'No matching conversations'
                        : sidebarTab === 'groups' ? 'No groups yet' : 'No direct chats yet'}
                    </p>
                    <Button variant="outline" className="gap-2"
                      onClick={() => setShowNewDialog(true)}>
                      <Plus className="h-4 w-4" />
                      {sidebarTab === 'groups' ? 'Create group' : 'New chat'}
                    </Button>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>

        {/* Active conversation. */}
        <Card className={`min-h-0 min-w-0 flex-1 flex-col overflow-hidden lg:flex ${showMobileList ? 'hidden' : 'flex'}`}>
          {selectedConversation ? (
            <>
              <CardHeader className="shrink-0 border-b p-3 sm:px-4">
                <div className="flex items-center gap-2">
                  <Button type="button" variant="ghost" size="icon"
                    aria-label="Back to conversations" className="h-10 w-10 shrink-0 lg:hidden"
                    onClick={() => setShowMobileList(true)}>
                    <ArrowLeft className="h-5 w-5" />
                  </Button>
                  <UserAvatar
                    name={selectedConversation.title}
                    avatarUrl={selectedConversation.type === 'GROUP'
                      ? selectedConversation.avatarUrl : directPartner?.avatarUrl}
                    online={selectedConversation.type === 'DIRECT' && directPartner?.online}
                    className="h-10 w-10" />
                  <div className="min-w-0 flex-1">
                    <CardTitle className="truncate text-base sm:text-lg">
                      {selectedConversation.title}
                    </CardTitle>
                    <p className="truncate text-xs text-muted-foreground">
                      {selectedConversation.type === 'GROUP'
                        ? `${selectedConversation.members.length} participants · ${onlineCount} online${selectedConversation.currentUserAdmin ? ' · You are an admin' : ''}`
                        : <LastSeen online={directPartner?.online} lastSeenAt={directPartner?.lastSeenAt} />}
                    </p>
                  </div>
                  <Button type="button" size="icon" variant="outline"
                    className="h-10 w-10 shrink-0"
                    title="Delete conversation for me"
                    aria-label="Delete conversation for me"
                    onClick={() => setConfirmDeleteChat(true)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                  {selectedConversation.type === 'GROUP' && (
                    <Button type="button" variant="outline" size="sm"
                      className="min-h-10 shrink-0 gap-2"
                      aria-label="Group information and settings"
                      onClick={() => setShowGroupDialog(true)}>
                      <Settings2 className="h-4 w-4" />
                      <span className="hidden sm:inline">Group info</span>
                    </Button>
                  )}
                </div>
              </CardHeader>

              {selectedConversation.e2eeEnabled ? (
                <p className="flex shrink-0 items-center gap-2 border-b bg-emerald-500/5 p-2 text-xs text-muted-foreground">
                  <Lock className="h-4 w-4 shrink-0" />
                  <span>End-to-end encrypted for trusted devices (beta). New encrypted messages reach linked browsers. Earlier messages may require the original device; older legacy history and group details may be unencrypted.</span>
                </p>
              ) : (
                <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b bg-amber-500/5 p-2 text-xs">
                  <span className="flex items-center gap-2"><LockOpen className="h-4 w-4" />
                    Legacy chat: messages are not end-to-end encrypted.</span>
                  {(selectedConversation.type === 'DIRECT' || selectedConversation.currentUserAdmin) && (
                    <Button type="button" size="sm" variant="outline"
                      disabled={!encryptionReady}
                      onClick={() => void enableEncryption()}>
                      Enable encryption
                    </Button>
                  )}
                </div>
              )}
              {messagesError && (
                <p role="alert" className="border-b p-2 text-sm text-destructive">
                  {messagesError}
                </p>
              )}
              <MessageThread
                messages={messages}
                isLoading={loadingMessages}
                onDelete={removeMessage}
                onForward={setForwardCandidate}
                canDeleteOthers={selectedConversation.type === 'GROUP' && selectedConversation.currentUserAdmin}
                members={selectedConversation.members}
                isGroup={selectedConversation.type === 'GROUP'}
              />
              {!canSend && (
                <p className="border-t bg-muted p-3 text-center text-sm text-muted-foreground">
                  {selectedConversation.e2eeEnabled&&!encryptionReady?'Link this browser to send encrypted messages.':'Only group admins can send messages in this group.'}
                </p>
              )}
              <TypingIndicator typingUsers={typingUsers.map(member => member.name)}
                className="shrink-0 border-t bg-muted/25" />
              <MessageInput onSend={send} onUploadFile={uploadFile}
                onTypingChange={updateTyping} disabled={!canSend}
                placeholder={canSend ? 'Type a message…' : selectedConversation.e2eeEnabled &&
                  !encryptionReady ? 'Trusted messaging device required' : 'Only admins can send'} />
            </>
          ) : (
            <CardContent className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 text-center">
              <UsersRound className="h-10 w-10 text-muted-foreground" />
              <h2 className="font-semibold">Choose a conversation</h2>
              <p className="max-w-sm text-sm text-muted-foreground">
                Send private messages or create a group with members of your company.
              </p>
              <Button type="button" variant="outline" onClick={() => setShowNewDialog(true)}>
                <Plus className="mr-2 h-4 w-4" /> Start a conversation
              </Button>
            </CardContent>
          )}
        </Card>
      </div>

      <ConfirmActionDialog
        open={confirmDeleteChat}
        onOpenChange={setConfirmDeleteChat}
        title="Delete this conversation?"
        description="The chat and its previous messages will disappear from your inbox. Other participants will retain their messages. New messages can make this conversation appear again."
        confirmLabel="Delete for me"
        onConfirm={deleteChatForMe}
      />
      <NewConversationDialog
        open={showNewDialog}
        onOpenChange={setShowNewDialog}
        onSubmit={create}
        initialType={sidebarTab === 'groups' ? 'GROUP' : 'DIRECT'}
      />
      <ForwardMessageDialog
        open={forwardCandidate !== null}
        onOpenChange={open => { if (!open) setForwardCandidate(null); }}
        message={forwardCandidate}
        conversations={conversations}
        onForward={forward}
      />
      <GroupManagementDialog
        open={showGroupDialog}
        onOpenChange={setShowGroupDialog}
        conversation={selectedConversation}
        onChanged={updateGroup}
        onLeft={leaveGroup}
      />
    </DashboardLayout>
  );
}
