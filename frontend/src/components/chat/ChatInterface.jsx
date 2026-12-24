import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Box, Paper, Typography, TextField, IconButton, Avatar, Chip,
  List, ListItem, ListItemAvatar, ListItemText, Divider,
  Badge, Menu, MenuItem, Tooltip, Stack, Alert, CircularProgress,
  Dialog, DialogTitle, DialogContent, DialogActions, Button, useMediaQuery
} from '@mui/material';
import {
  Send, AttachFile, MoreVert, Reply, Delete,
  Check, DoneAll, Schedule, Person, AdminPanelSettings,
  Close, Image, Description, GetApp, VisibilityOff, KeyboardArrowDown, ArrowBack
} from '@mui/icons-material';
import { styled, alpha, useTheme } from '@mui/material/styles';
import { formatDistanceToNow } from 'date-fns';
import { id } from 'date-fns/locale';
import useChatStore from '../../stores/chatStore';
import useAuthStore from '../../stores/authStore';
import chatApi from '../../services/chatApi';

const ChatContainer = styled(Paper)(({ theme }) => ({
  height: '100%',
  minHeight: 600,
  display: 'flex',
  flexDirection: 'column',
  borderRadius: 16,
  overflow: 'hidden',
  border: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
  boxShadow: '0 8px 32px rgba(0,0,0,0.08)',
}));

const ChatHeader = styled(Box)(({ theme }) => ({
  padding: theme.spacing(2, 3),
  gap: theme.spacing(1),
  [theme.breakpoints.down('md')]: {
    padding: theme.spacing(1.25, 1.5),
  },
  borderBottom: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
  background: `linear-gradient(135deg, 
    ${alpha(theme.palette.primary.main, 0.05)} 0%, 
    ${alpha(theme.palette.secondary.main, 0.05)} 100%)`,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
}));

const MessagesContainer = styled(Box)(({ theme }) => ({
  flex: 1,
  overflowY: 'auto',
  padding: theme.spacing(1),
  backgroundColor: alpha(theme.palette.background.default, 0.3),
  
  '&::-webkit-scrollbar': {
    width: 6,
  },
  '&::-webkit-scrollbar-track': {
    background: alpha(theme.palette.grey[300], 0.2),
  },
  '&::-webkit-scrollbar-thumb': {
    background: alpha(theme.palette.grey[500], 0.3),
    borderRadius: 3,
  },
}));

const MessageBubble = styled(Box, {
  shouldForwardProp: (prop) => prop !== 'isOwn' && prop !== 'isAdmin'
})(({ theme, isOwn, isAdmin }) => ({
  maxWidth: '70%',
  padding: theme.spacing(1.5, 2),
  borderRadius: 18,
  [theme.breakpoints.down('md')]: {
    maxWidth: '82%',
    padding: theme.spacing(1.25, 1.75),
  },
  marginBottom: theme.spacing(1),
  position: 'relative',
  wordBreak: 'break-word',
  
  backgroundColor: isOwn 
    ? theme.palette.primary.main
    : isAdmin 
      ? alpha(theme.palette.secondary.main, 0.1)
      : theme.palette.action.hover,
  
  color: isOwn 
    ? theme.palette.primary.contrastText
    : theme.palette.text.primary,
  
  alignSelf: isOwn ? 'flex-end' : 'flex-start',
  
  '&::before': {
    content: '""',
    position: 'absolute',
    width: 0,
    height: 0,
    border: '8px solid transparent',
    
    ...(isOwn ? {
      right: -8,
      top: '50%',
      transform: 'translateY(-50%)',
      borderLeftColor: theme.palette.primary.main,
    } : {
      left: -8,
      top: '50%',
      transform: 'translateY(-50%)',
      borderRightColor: isAdmin 
        ? alpha(theme.palette.secondary.main, 0.1)
        : theme.palette.action.hover,
    }),
  },
}));

const InputContainer = styled(Box)(({ theme }) => ({
  padding: theme.spacing(2, 3),
  [theme.breakpoints.down('md')]: {
    padding: theme.spacing(1, 1.5),
    paddingBottom: `calc(${theme.spacing(1)} + env(safe-area-inset-bottom))`,
  },
  borderTop: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
  backgroundColor: theme.palette.background.paper,
  display: 'flex',
  alignItems: 'flex-end',
  gap: theme.spacing(1),
  position: 'relative',
}));

const StatusIcon = ({ status }) => {
  switch (status) {
    case 'sent':
      return <Check fontSize="small" sx={{ color: 'text.secondary' }} />;
    case 'delivered':
      return <DoneAll fontSize="small" sx={{ color: 'text.secondary' }} />;
    case 'read':
      return <DoneAll fontSize="small" sx={{ color: 'primary.main' }} />;
    default:
      return <Schedule fontSize="small" sx={{ color: 'text.disabled' }} />;
  }
};

// Determine backend base for uploads by removing '/v1/api' from API URL
const BACKEND_UPLOAD_URL = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/v1\/api\/?$/,'')
  : 'http://localhost:6060';

// Gaya kontainer saat chat dibuka layar penuh di ponsel (lihat ResponsiveChat).
const FULL_SCREEN_SX = {
  borderRadius: 0,
  border: 'none',
  boxShadow: 'none',
  minHeight: 0,
  height: '100%',
};

/**
 * @param {object} props
 * @param {boolean} [props.placeholder]
 * @param {() => void} [props.onBack] bila diisi, chat tampil layar penuh
 *   (mode ponsel) dengan tombol kembali ke daftar percakapan di header.
 */
const ChatInterface = ({ 
  placeholder = false,
  onBack,
}) => {
  const theme = useTheme();
  // Di layar sentuh kecil, menu pesan dibuka dengan mengetuk bubble; tombol
  // titik tiga di samping bubble disembunyikan agar bubble bisa lebih lebar.
  const isCompact = useMediaQuery(theme.breakpoints.down('md'));
  const containerSx = onBack ? FULL_SCREEN_SX : undefined;
  const { user } = useAuthStore();
  const { 
    currentReport, 
    messages = [],
    isMessagesLoading, 
    error, 
    sendMessage, 
    deleteMessage,
    sendTypingIndicator,
    typingUsers,
    clearError
  } = useChatStore();
  
  const [newMessage, setNewMessage] = useState('');
  const [selectedFile, setSelectedFile] = useState(null);
  const [anchorEl, setAnchorEl] = useState(null);
  const [selectedMessage, setSelectedMessage] = useState(null);
  const [filePreviewOpen, setFilePreviewOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState(null);
  const [isTyping, setIsTyping] = useState(false);
  const [replyingTo, setReplyingTo] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [messageToDelete, setMessageToDelete] = useState(null);
  // Fix H2: status pengiriman + feedback error (sebelumnya gagal diam-diam).
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState('');
  
  const messagesEndRef = useRef(null);
  const messagesContainerRef = useRef(null);
  const fileInputRef = useRef(null);
  const typingTimeoutRef = useRef(null);

  // ── Smart auto-scroll ─────────────────────────────────────────────────────
  // Hanya scroll otomatis bila pengguna sudah berada di dekat bawah
  // (<= 150px); bila sedang membaca riwayat di atas, tampilkan tombol
  // "Pesan baru" alih-alih menarik paksa tampilan ke bawah.
  const NEAR_BOTTOM_THRESHOLD = 150;
  const isNearBottomRef = useRef(true);
  const prevMessagesCountRef = useRef(0);
  const [showNewMessageButton, setShowNewMessageButton] = useState(false);

  // Gulung kontainer pesan saja. scrollIntoView ikut menggulung halaman induk
  // (di ponsel seluruh halaman melompat ke bawah).
  const scrollMessagesToBottom = useCallback((behavior = 'smooth') => {
    const el = messagesContainerRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior });
  }, []);

  const scrollToBottom = useCallback((behavior = 'smooth') => {
    scrollMessagesToBottom(behavior);
    isNearBottomRef.current = true;
    setShowNewMessageButton(false);
  }, [scrollMessagesToBottom]);

  // Saat berpindah laporan, reset status scroll dan kembali ke bawah
  useEffect(() => {
    isNearBottomRef.current = true;
    prevMessagesCountRef.current = 0;
    setShowNewMessageButton(false);
  }, [currentReport?.id]);

  const handleMessagesScroll = () => {
    const el = messagesContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const nearBottom = distanceFromBottom <= NEAR_BOTTOM_THRESHOLD;
    isNearBottomRef.current = nearBottom;
    if (nearBottom) setShowNewMessageButton(false);
  };

  useEffect(() => {
    // Selama memuat, daftar pesan belum dirender (spinner); tunggu selesai
    // agar pesan terbaru langsung terlihat saat percakapan dibuka.
    if (isMessagesLoading) return;
    const count = messages?.length || 0;
    const isFirstPaint = prevMessagesCountRef.current === 0;
    const grew = count > prevMessagesCountRef.current;
    prevMessagesCountRef.current = count;
    if (!count) return;

    const lastMessage = messages[count - 1];
    const isOwnLastMessage =
      lastMessage?.senderId != null && lastMessage.senderId === user?.id;

    if (isNearBottomRef.current || isOwnLastMessage) {
      // Selalu ikuti pesan yang dikirim sendiri, atau bila sudah di bawah
      scrollMessagesToBottom(isFirstPaint ? 'auto' : 'smooth');
      setShowNewMessageButton(false);
    } else if (grew) {
      setShowNewMessageButton(true);
    }
  }, [messages, user?.id, isMessagesLoading, scrollMessagesToBottom]);

  const handleSendMessage = async () => {
    if (!newMessage.trim() && !selectedFile) return;
    if (!currentReport) return;
    if (isSending) return; // cegah double-submit

    setIsSending(true);
    setSendError('');

    try {
      let attachments = [];
      if (selectedFile) {
        // Upload the selected file first
        const uploaded = await chatApi.uploadFile(currentReport.id, selectedFile);
        attachments = uploaded.map((att) => att.token);
      }

      const contentToSend = newMessage.trim() || '📁 File terlampir';
      await sendMessage(contentToSend, attachments, replyingTo?.id);
      setNewMessage('');
      setSelectedFile(null);
      setReplyingTo(null);
      
      // Stop typing indicator
      if (isTyping) {
        sendTypingIndicator(false);
        setIsTyping(false);
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      const message =
        error?.response?.data?.message ||
        error?.message ||
        'Gagal mengirim pesan. Periksa koneksi Anda dan coba lagi.';
      setSendError(message);
    } finally {
      setIsSending(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleInputChange = (e) => {
    setNewMessage(e.target.value);
    
    // Handle typing indicator
    if (!isTyping && e.target.value.trim()) {
      setIsTyping(true);
      sendTypingIndicator(true);
    }
    
    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
    
    // Set new timeout to stop typing indicator
    typingTimeoutRef.current = setTimeout(() => {
      if (isTyping) {
        setIsTyping(false);
        sendTypingIndicator(false);
      }
    }, 1000);
  };

  // Cleanup typing timeout on unmount
  useEffect(() => {
    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, []);

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (file) {
      setSelectedFile(file);
    }
    e.target.value = null;
  };

  const handleMenuOpen = (event, message) => {
    setAnchorEl(event.currentTarget);
    setSelectedMessage(message);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
    setSelectedMessage(null);
  };

  const formatMessageTime = (timestamp) => {
    return formatDistanceToNow(new Date(timestamp), { 
      addSuffix: true, 
      locale: id 
    });
  };

  // Lampiran berada di dalam bubble yang di ponsel membuka menu pesan saat
  // diketuk; hentikan event agar hanya pratinjau yang terbuka.
  const openFilePreview = (event, attachment) => {
    event.stopPropagation();
    setPreviewFile(attachment);
    setFilePreviewOpen(true);
  };

  const renderFileAttachment = (attachment) => {
    const isImage = attachment.fileType?.startsWith('image/');
    
    if (isImage) {
      return (
        <Box
          key={attachment.id || attachment.token}
          sx={{
            mt: 1,
            mb: 0.5,
            borderRadius: 2,
            overflow: 'hidden',
            border: `1px solid ${alpha(theme.palette.divider, 0.2)}`,
            cursor: 'pointer',
            maxWidth: '100%',
            position: 'relative',
            '&:hover': {
              '& .download-overlay': {
                opacity: 1,
              }
            }
          }}
          onClick={(event) => openFilePreview(event, attachment)}
        >
          <Box
            component="img"
            src={`${BACKEND_UPLOAD_URL}${attachment.filePath}`} 
            alt={attachment.fileName}
            crossOrigin="use-credentials"
            sx={{
              display: 'block',
              maxWidth: '100%',
              maxHeight: '250px',
              objectFit: 'cover'
            }}
          />
          <Box 
            className="download-overlay"
            sx={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              bgcolor: 'rgba(0,0,0,0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              opacity: 0,
              transition: 'opacity 0.2s',
              color: 'white'
            }}
          >
            <GetApp fontSize="large" />
          </Box>
        </Box>
      );
    }

    return (
      <Box
        key={attachment.id || attachment.token}
        sx={{
          mt: 1,
          p: 1.5,
          borderRadius: 2,
          bgcolor: alpha(theme.palette.background.paper, 0.8),
          border: `1px solid ${alpha(theme.palette.divider, 0.2)}`,
          cursor: 'pointer',
          '&:hover': {
            bgcolor: alpha(theme.palette.background.paper, 0.9),
          }
        }}
        onClick={(event) => openFilePreview(event, attachment)}
      >
        <Stack direction="row" alignItems="center" spacing={1}>
          <Description fontSize="small" />
          <Typography variant="body2" sx={{ flex: 1 }}>
            {attachment.fileName}
          </Typography>
          <IconButton size="small">
            <GetApp fontSize="small" />
          </IconButton>
        </Stack>
      </Box>
    );
  };

  const handleReplyClick = () => {
    setReplyingTo(selectedMessage);
    handleMenuClose();
  };

  const handleDeleteClick = () => {
    setMessageToDelete(selectedMessage);
    setDeleteConfirmOpen(true);
    handleMenuClose();
  };

  const confirmDeleteMessage = async () => {
    if (!messageToDelete) return;
    try {
      await deleteMessage(messageToDelete.id);
      setDeleteConfirmOpen(false);
      setMessageToDelete(null);
    } catch (error) {
      console.error('Failed to delete message:', error);
    }
  };

  // Get current data
  const reportId = currentReport?.registrationNumber;
  const reportTitle = currentReport?.title || '';
  const loading = isMessagesLoading; 
  const currentUser = user;

  // ── Indikator mengetik untuk laporan aktif ────────────────────────────────
  // Pada laporan anonim, identitas pelapor dikirim sebagai pseudonim
  // 'reporter' — wajib ditampilkan sebagai "Anonim" tanpa mencari nama asli.
  const typingUserIds = currentReport ? (typingUsers?.[currentReport.id] || []) : [];

  const getTypingName = (userId) => {
    if (currentReport?.isAnonymous && userId === 'reporter') return 'Anonim';
    // Coba ambil nama pengirim dari pesan yang sudah dimuat
    const sender = messages?.find(
      (m) => m.senderId != null && String(m.senderId) === String(userId)
    )?.sender;
    return sender?.name || 'Admin';
  };

  const typingLabel = typingUserIds.length
    ? `${typingUserIds.map(getTypingName).join(', ')} sedang mengetik…`
    : '';

  // Placeholder state
  // Mode layar penuh (ponsel) sebelum laporan selesai dipilih: tampilkan
  // tombol kembali dan indikator memuat, bukan panduan "pilih laporan".
  if (onBack && !placeholder && !currentReport) {
    return (
      <ChatContainer sx={containerSx}>
        <ChatHeader>
          <IconButton edge="start" onClick={onBack} aria-label="Kembali ke daftar percakapan">
            <ArrowBack />
          </IconButton>
        </ChatHeader>
        <Box sx={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', p: 3 }}>
          {error ? (
            <Alert severity="error" onClose={clearError}>{error}</Alert>
          ) : (
            <CircularProgress />
          )}
        </Box>
      </ChatContainer>
    );
  }

  if (placeholder || !currentReport) {
    return (
      <ChatContainer>
        <Box sx={{ 
          display: 'flex', 
          flexDirection: 'column', 
          alignItems: 'center', 
          justifyContent: 'center',
          height: '100%',
          p: 4,
          textAlign: 'center'
        }}>
          <AdminPanelSettings sx={{ fontSize: 80, color: 'text.disabled', mb: 2 }} />
          <Typography variant="h6" color="text.secondary" gutterBottom>
            Chat Interface
          </Typography>
          <Typography variant="body2" color="text.secondary">
            Pilih laporan untuk memulai komunikasi dengan pelapor
          </Typography>
          <Alert severity="info" sx={{ mt: 3, maxWidth: 400 }}>
            <Typography variant="body2">
              Pilih laporan dari daftar chat untuk memulai atau melanjutkan percakapan
              dengan {user?.role === 'ADMIN' ? 'pelapor' : 'admin'}.
            </Typography>
          </Alert>
        </Box>
      </ChatContainer>
    );
  }

  return (
    <ChatContainer sx={containerSx}>
      {/* Chat Header */}
      <ChatHeader>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 1.25, md: 2 }, minWidth: 0 }}>
          {onBack && (
            <IconButton edge="start" onClick={onBack} aria-label="Kembali ke daftar percakapan">
              <ArrowBack />
            </IconButton>
          )}
          <Avatar sx={{
            bgcolor: currentReport?.isAnonymous ? 'warning.light' : 'primary.main',
            color: currentReport?.isAnonymous ? 'warning.dark' : 'common.white',
          }}>
            {currentReport?.isAnonymous ? <VisibilityOff /> : <Person />}
          </Avatar>
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ minWidth: 0 }}>
              <Typography variant="subtitle1" fontWeight={600} noWrap={isCompact} sx={{ lineHeight: 1.3 }}>
                {reportTitle || `Laporan #${reportId}`}
              </Typography>
              {currentReport?.isAnonymous && (
                <Chip
                  icon={<VisibilityOff sx={{ fontSize: 14 }} />}
                  label="Anonim"
                  size="small"
                  variant="outlined"
                  sx={{
                    height: 22,
                    fontSize: '0.7rem',
                    color: 'warning.main',
                    borderColor: 'warning.main',
                    '& .MuiChip-icon': { color: 'warning.main' },
                  }}
                />
              )}
            </Stack>
            <Typography variant="caption" color="text.secondary" noWrap component="div">
              Laporan: {reportId}
            </Typography>
          </Box>
        </Box>
        
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Badge badgeContent={messages?.filter(m => !m.isRead).length || 0} color="error">
            <IconButton size="small">
              <MoreVert />
            </IconButton>
          </Badge>
        </Box>
      </ChatHeader>

      {/* Messages */}
      <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', position: 'relative', minHeight: 0 }}>
        <MessagesContainer ref={messagesContainerRef} onScroll={handleMessagesScroll}>
        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
            <CircularProgress />
          </Box>
        ) : !messages || messages.length === 0 ? (
          <Box sx={{ 
            display: 'flex', 
            flexDirection: 'column', 
            alignItems: 'center', 
            justifyContent: 'center',
            height: '100%',
            textAlign: 'center'
          }}>
            <Typography variant="body2" color="text.secondary">
              Belum ada pesan dalam percakapan ini
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Mulai komunikasi dengan mengirim pesan pertama
            </Typography>
          </Box>
        ) : (
          <Stack spacing={{ xs: 1.5, md: 2 }} sx={{ p: { xs: 1.5, md: 2 } }}>
            {error && (
              <Alert severity="error" onClose={clearError} sx={{ mb: 2 }}>
                {error}
              </Alert>
            )}
            
            {messages?.map((message, index) => {
              const isOwn = message.senderId === currentUser?.id;
              const isAdmin = message.sender?.role === 'ADMIN';
              const showAvatar = index === 0 || 
                messages?.[index - 1]?.senderId !== message.senderId;
              
              return (
                <Box key={message.id}>
                  {showAvatar && (
                    <Box sx={{ 
                      display: 'flex', 
                      alignItems: 'center', 
                      gap: 1, 
                      mb: 1,
                      justifyContent: isOwn ? 'flex-end' : 'flex-start'
                    }}>
                      {!isOwn && (
                        <Avatar sx={{ 
                          width: 24, 
                          height: 24, 
                          bgcolor: isAdmin ? 'secondary.main' : 'primary.light'
                        }}>
                          {isAdmin ? <AdminPanelSettings fontSize="small" /> : <Person fontSize="small" />}
                        </Avatar>
                      )}
                      <Typography variant="caption" color="text.secondary">
                        {message.sender?.name}
                        {isAdmin && (
                          <Chip 
                            label="Admin" 
                            size="small" 
                            color="secondary" 
                            sx={{ ml: 1, height: 16, fontSize: '0.6rem' }}
                          />
                        )}
                      </Typography>
                    </Box>
                  )}
                  
                  <Box sx={{ 
                    display: 'flex', 
                    justifyContent: isOwn ? 'flex-end' : 'flex-start',
                    alignItems: 'flex-end',
                    gap: 1
                  }}>
                    <MessageBubble
                      isOwn={isOwn}
                      isAdmin={isAdmin}
                      onClick={isCompact ? (e) => handleMenuOpen(e, message) : undefined}
                      sx={isCompact ? { cursor: 'pointer' } : undefined}
                    >
                      {/* Reply quote */}
                      {message.replyTo && (
                        <Box sx={{
                          mb: 1,
                          p: 1,
                          borderRadius: 1.5,
                          borderLeft: `3px solid ${isOwn ? 'rgba(255,255,255,0.5)' : theme.palette.primary.main}`,
                          bgcolor: isOwn 
                            ? 'rgba(255,255,255,0.15)' 
                            : alpha(theme.palette.primary.main, 0.08),
                          cursor: 'pointer',
                        }}>
                          <Typography variant="caption" fontWeight={700} sx={{ 
                            color: isOwn ? 'rgba(255,255,255,0.85)' : 'primary.main',
                            display: 'block'
                          }}>
                            {message.replyTo.sender?.name || 'Pengguna'}
                          </Typography>
                          <Typography variant="caption" sx={{ 
                            color: isOwn ? 'rgba(255,255,255,0.7)' : 'text.secondary',
                            display: '-webkit-box',
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: 'vertical',
                            overflow: 'hidden',
                          }}>
                            {message.replyTo.content}
                          </Typography>
                        </Box>
                      )}
                      <Typography variant="body2" sx={{ mb: 0.5 }}>
                        {message.content}
                      </Typography>
                      
                      {message.attachments?.map((attachment) => 
                        renderFileAttachment(attachment)
                      )}
                      
                      <Box sx={{ 
                        display: 'flex', 
                        alignItems: 'center', 
                        justifyContent: 'space-between',
                        mt: 0.5,
                        gap: 1
                      }}>
                        <Typography variant="caption" sx={{ 
                          opacity: 0.8,
                          fontSize: '0.7rem'
                        }}>
                          {formatMessageTime(message.createdAt)}
                        </Typography>
                        
                        {isOwn && (
                          <StatusIcon status={message.status || 'sent'} />
                        )}
                      </Box>
                    </MessageBubble>
                    
                    {!isCompact && (
                      <IconButton 
                        size="small" 
                        sx={{ opacity: 0.5 }}
                        onClick={(e) => handleMenuOpen(e, message)}
                        aria-label="Opsi pesan"
                      >
                        <MoreVert fontSize="small" />
                      </IconButton>
                    )}
                  </Box>
                </Box>
              );
            })}
            <div ref={messagesEndRef} />
          </Stack>
        )}
        </MessagesContainer>

        {/* Tombol mengambang: ada pesan baru saat pengguna membaca riwayat */}
        {showNewMessageButton && (
          <Button
            variant="contained"
            size="small"
            startIcon={<KeyboardArrowDown />}
            onClick={() => scrollToBottom()}
            sx={{
              position: 'absolute',
              bottom: 16,
              left: '50%',
              transform: 'translateX(-50%)',
              borderRadius: 999,
              px: 2,
              whiteSpace: 'nowrap',
              boxShadow: 3,
            }}
          >
            Pesan baru
          </Button>
        )}
      </Box>

      {/* Indikator mengetik */}
      <Box sx={{ px: { xs: 2, md: 3 }, height: 20, display: 'flex', alignItems: 'center' }}>
        {typingLabel && (
          <Typography variant="caption" color="text.secondary" fontStyle="italic" noWrap>
            {typingLabel}
          </Typography>
        )}
      </Box>

      {/* Reply Preview Bar */}
      {replyingTo && (
        <Box sx={{
          px: 3,
          py: 1.5,
          borderTop: `1px solid ${alpha(theme.palette.divider, 0.1)}`,
          bgcolor: alpha(theme.palette.primary.main, 0.04),
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
        }}>
          <Reply sx={{ color: 'primary.main', fontSize: 20 }} />
          <Box sx={{
            flex: 1,
            borderLeft: `3px solid ${theme.palette.primary.main}`,
            pl: 1.5,
            py: 0.5,
          }}>
            <Typography variant="caption" fontWeight={700} color="primary.main" display="block">
              {replyingTo.sender?.name || 'Pengguna'}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{
              display: '-webkit-box',
              WebkitLineClamp: 1,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}>
              {replyingTo.content}
            </Typography>
          </Box>
          <IconButton size="small" onClick={() => setReplyingTo(null)}>
            <Close fontSize="small" />
          </IconButton>
        </Box>
      )}

      {/* Input Area */}
      <InputContainer>
        {sendError && (
          <Alert
            severity="error"
            onClose={() => setSendError('')}
            sx={{ position: 'absolute', bottom: '100%', left: 0, right: 0, borderRadius: 0 }}
          >
            {sendError}
          </Alert>
        )}
        {selectedFile && (
          <Box sx={{ 
            position: 'absolute', 
            bottom: '100%', 
            left: 0, 
            right: 0,
            p: 2,
            bgcolor: 'background.paper',
            borderTop: '1px solid',
            borderColor: 'divider'
          }}>
            <Stack direction="row" alignItems="center" spacing={2}>
              <AttachFile fontSize="small" />
              <Typography variant="body2" sx={{ flex: 1 }}>
                {selectedFile.name}
              </Typography>
              <IconButton 
                size="small" 
                onClick={() => setSelectedFile(null)}
              >
                <Close fontSize="small" />
              </IconButton>
            </Stack>
          </Box>
        )}
        
        <IconButton 
          onClick={() => fileInputRef.current?.click()}
          sx={{ alignSelf: 'flex-end', mb: 0.5 }}
        >
          <AttachFile />
        </IconButton>
        
        <TextField
          fullWidth
          multiline
          maxRows={4}
          value={newMessage}
          onChange={handleInputChange}
          onKeyDown={handleKeyPress}
          placeholder="Ketik pesan..."
          variant="outlined"
          size="small"
          disabled={!currentReport || isSending}
          sx={{
            '& .MuiOutlinedInput-root': {
              borderRadius: 3,
            }
          }}
        />
        
        <IconButton 
          onClick={handleSendMessage}
          disabled={isSending || (!newMessage.trim() && !selectedFile)}
          color="primary"
          aria-label="Kirim pesan"
          sx={{ 
            alignSelf: 'flex-end', 
            mb: 0.5,
            bgcolor: 'primary.main',
            color: 'white',
            '&:hover': {
              bgcolor: 'primary.dark',
            },
            '&:disabled': {
              bgcolor: 'grey.300',
              color: 'grey.500',
            }
          }}
        >
          {isSending ? <CircularProgress size={20} color="inherit" /> : <Send />}
        </IconButton>
        
        <input
          ref={fileInputRef}
          type="file"
          hidden
          onChange={handleFileSelect}
          accept="image/*,.pdf,.doc,.docx"
        />
      </InputContainer>

      {/* Message Actions Menu */}
      <Menu
        anchorEl={anchorEl}
        open={Boolean(anchorEl)}
        onClose={handleMenuClose}
      >
        <MenuItem onClick={handleReplyClick}>
          <Reply fontSize="small" sx={{ mr: 1 }} />
          Balas
        </MenuItem>
        <MenuItem onClick={handleDeleteClick}>
          <Delete fontSize="small" sx={{ mr: 1 }} />
          Hapus
        </MenuItem>
      </Menu>

      {/* File Preview Dialog */}
      <Dialog 
        open={filePreviewOpen} 
        onClose={() => setFilePreviewOpen(false)}
        maxWidth="md"
        fullWidth
      >
        <DialogTitle>
          Preview File
        </DialogTitle>
        <DialogContent>
          {previewFile && (
            <Box sx={{ textAlign: 'center' }}>
              {previewFile.fileType?.startsWith('image/') ? (
                <img 
                  src={`${BACKEND_UPLOAD_URL}${previewFile.filePath}`} 
                  alt={previewFile.fileName}
                  crossOrigin="use-credentials"
                  style={{ maxWidth: '100%', maxHeight: '400px' }}
                />
              ) : (
                <Box sx={{ p: 4 }}>
                  <Description sx={{ fontSize: 80, color: 'text.disabled', mb: 2 }} />
                  <Typography variant="h6">{previewFile.fileName}</Typography>
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setFilePreviewOpen(false)}>
            Tutup
          </Button>
          {previewFile && (
            <Button 
              variant="contained" 
              startIcon={<GetApp />} 
              component="a"
              href={`${BACKEND_UPLOAD_URL}${previewFile.filePath}`} 
              download={previewFile.fileName}
            >
              Download
            </Button>
          )}
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteConfirmOpen}
        onClose={() => { setDeleteConfirmOpen(false); setMessageToDelete(null); }}
        PaperProps={{ sx: { borderRadius: 3, p: 1 } }}
      >
        <DialogTitle sx={{ pb: 0.5 }}>
          <Typography variant="h6" fontWeight={700}>Hapus Pesan?</Typography>
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Pesan yang dihapus tidak dapat dikembalikan. Apakah Anda yakin ingin menghapus pesan ini?
          </Typography>
          {messageToDelete && (
            <Box sx={{
              mt: 2,
              p: 1.5,
              borderRadius: 2,
              bgcolor: alpha(theme.palette.grey[500], 0.08),
              borderLeft: `3px solid ${theme.palette.error.main}`,
            }}>
              <Typography variant="body2" sx={{
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}>
                {messageToDelete.content}
              </Typography>
            </Box>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button 
            onClick={() => { setDeleteConfirmOpen(false); setMessageToDelete(null); }}
            sx={{ borderRadius: 2 }}
          >
            Batal
          </Button>
          <Button 
            variant="contained" 
            color="error" 
            onClick={confirmDeleteMessage}
            sx={{ borderRadius: 2 }}
          >
            Ya, Hapus
          </Button>
        </DialogActions>
      </Dialog>
    </ChatContainer>
  );
};

export default ChatInterface;