import { useEffect, useState, useRef } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { api } from '../services/api';
import { useAuthStore } from '../store/authStore';
import { Ionicons } from '@expo/vector-icons';

const C = {
  bg: '#050A14',
  card: '#0D1520',
  border: '#1C2B3A',
  accent: '#1D6AFF',
  text: '#E8EDF5',
  textSub: '#8AA0B6',
  textMuted: '#50657A',
};

type UserShort = {
  id: string;
  name: string;
  email: string;
  role: string;
};

type Message = {
  id: string;
  content: string;
  senderId: string;
  receiverId: string;
  createdAt: string;
};

export default function ChatScreen() {
  const currentUser = useAuthStore((s) => s.user);
  const [conversations, setConversations] = useState<UserShort[]>([]);
  const [activeUser, setActiveUser] = useState<UserShort | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [availableUsers, setAvailableUsers] = useState<UserShort[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadingChat, setLoadingChat] = useState(false);
  const [showUserList, setShowUserList] = useState(false);

  const flatListRef = useRef<FlatList>(null);

  // Load conversations list
  const loadConversations = async () => {
    try {
      const res = await api.get('/messages/conversations');
      setConversations(res.data || []);
    } catch (e) {
      console.warn('Error loading conversations', e);
    } finally {
      setLoading(false);
    }
  };

  // Load available users to start new chat
  const loadAvailableUsers = async () => {
    try {
      const res = await api.get('/users');
      // Filter out self
      const filtered = (res.data || []).filter((u: any) => u.id !== currentUser?.id);
      setAvailableUsers(filtered);
    } catch (e) {
      console.warn('Error loading users', e);
    }
  };

  // Load chat thread
  const selectUser = async (user: UserShort) => {
    setActiveUser(user);
    setLoadingChat(true);
    setShowUserList(false);
    try {
      const res = await api.get(`/messages/thread/${user.id}`);
      setMessages(res.data || []);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
    } catch (e) {
      console.warn('Error loading chat thread', e);
    } finally {
      setLoadingChat(false);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !activeUser) return;
    const content = newMessage.trim();
    setNewMessage('');
    try {
      const res = await api.post('/messages', {
        content,
        receiverId: activeUser.id,
      });
      setMessages((prev) => [...prev, res.data]);
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 100);
      void loadConversations();
    } catch (e) {
      console.warn('Error sending message', e);
    }
  };

  useEffect(() => {
    // Avoid depending on implicit closure values; keep calls stable by using the currentUser value.
    void (async () => {
      await loadConversations();
      await loadAvailableUsers();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={C.accent} size="large" />
      </View>
    );
  }

  // Render direct chat thread
  if (activeUser) {
    return (
      <SafeAreaView style={styles.screen}>
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={{ flex: 1 }}
        >
          {/* Chat Header */}
          <View style={styles.chatHeader}>
            <TouchableOpacity onPress={() => setActiveUser(null)} style={styles.backBtn}>
              <Ionicons name="arrow-back" size={24} color={C.accent} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
              <Text style={styles.chatTitle}>{activeUser.name}</Text>
              <Text style={styles.chatSubtitle}>{activeUser.role}</Text>
            </View>
            <TouchableOpacity onPress={() => selectUser(activeUser)} style={styles.refreshBtn}>
              <Ionicons name="refresh" size={20} color={C.textSub} />
            </TouchableOpacity>
          </View>

          {/* Messages List */}
          {loadingChat ? (
            <View style={styles.center}>
              <ActivityIndicator color={C.accent} />
            </View>
          ) : (
            <FlatList
              ref={flatListRef}
              data={messages}
              keyExtractor={(item) => item.id}
              contentContainerStyle={styles.messageList}
              renderItem={({ item }) => {
                const isSelf = item.senderId === currentUser?.id;
                return (
                  <View style={[styles.messageBubbleWrap, isSelf ? styles.msgSelf : styles.msgOther]}>
                    <View style={[styles.bubble, isSelf ? styles.bubbleSelf : styles.bubbleOther]}>
                      <Text style={styles.bubbleText}>{item.content}</Text>
                      <Text style={styles.bubbleTime}>
                        {new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </Text>
                    </View>
                  </View>
                );
              }}
              onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
            />
          )}

          {/* Chat Input */}
          <View style={styles.inputArea}>
            <TextInput
              style={styles.chatInput}
              placeholder="Report issue or type message..."
              placeholderTextColor={C.textMuted}
              value={newMessage}
              onChangeText={setNewMessage}
            />
            <TouchableOpacity style={styles.sendBtn} onPress={handleSendMessage}>
              <Ionicons name="send" size={20} color="#fff" />
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  // Render conversations list & start new chat view
  return (
    <SafeAreaView style={styles.screen}>
      <View style={styles.header}>
        <Text style={styles.title}>Reports & Chat</Text>
        <TouchableOpacity
          style={styles.newChatBtn}
          onPress={() => setShowUserList(!showUserList)}
        >
          <Ionicons name={showUserList ? 'close' : 'create-outline'} size={24} color={C.accent} />
        </TouchableOpacity>
      </View>

      {showUserList ? (
        <FlatList
          data={availableUsers}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={<Text style={styles.sectionTitle}>Start a report with:</Text>}
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.userCard} onPress={() => selectUser(item)}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.name.slice(0, 2).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.userName}>{item.name}</Text>
                <Text style={styles.userRole}>{item.role}</Text>
              </View>
            </TouchableOpacity>
          )}
        />
      ) : (
        <FlatList
          data={conversations}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="chatbubble-ellipses-outline" size={48} color={C.textMuted} />
              <Text style={styles.emptyText}>No reports yet</Text>
              <Text style={styles.emptySub}>Tap the pencil icon to start a new chat report with a worker or admin.</Text>
            </View>
          }
          renderItem={({ item }) => (
            <TouchableOpacity style={styles.userCard} onPress={() => selectUser(item)}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>{item.name.slice(0, 2).toUpperCase()}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.userName}>{item.name}</Text>
                <Text style={styles.userRole}>{item.role}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={C.textMuted} />
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  center: { flex: 1, backgroundColor: C.bg, alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  title: { fontSize: 24, fontWeight: '900', color: C.text },
  newChatBtn: { padding: 6 },
  listContent: { padding: 16 },
  sectionTitle: { color: C.textSub, fontSize: 13, fontWeight: '800', marginBottom: 12, textTransform: 'uppercase' },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: C.border,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(29,106,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: C.accent, fontWeight: '800', fontSize: 13 },
  userName: { color: C.text, fontWeight: '800', fontSize: 14 },
  userRole: { color: C.textSub, fontSize: 11, marginTop: 2 },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 120, gap: 10 },
  emptyText: { color: C.text, fontSize: 18, fontWeight: '800' },
  emptySub: { color: C.textSub, fontSize: 13, textAlign: 'center', paddingHorizontal: 40, lineHeight: 18 },

  // Chat interface
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.border,
  },
  backBtn: { padding: 4 },
  refreshBtn: { padding: 6 },
  chatTitle: { color: C.text, fontSize: 16, fontWeight: '800' },
  chatSubtitle: { color: C.accent, fontSize: 11, fontWeight: '700' },
  messageList: { padding: 16, gap: 12 },
  messageBubbleWrap: { flexDirection: 'row', width: '100%' },
  msgSelf: { justifyContent: 'flex-end' },
  msgOther: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '75%',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 4,
  },
  bubbleSelf: { backgroundColor: C.accent, borderBottomRightRadius: 4 },
  bubbleOther: { backgroundColor: C.card, borderBottomLeftRadius: 4, borderWidth: 1, borderColor: C.border },
  bubbleText: { color: '#fff', fontSize: 14, lineHeight: 18 },
  bubbleTime: { color: 'rgba(255,255,255,0.6)', fontSize: 9, alignSelf: 'flex-end' },
  inputArea: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: C.border,
    backgroundColor: C.bg,
  },
  chatInput: {
    flex: 1,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    borderRadius: 20,
    height: 40,
    paddingHorizontal: 16,
    color: C.text,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: C.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
