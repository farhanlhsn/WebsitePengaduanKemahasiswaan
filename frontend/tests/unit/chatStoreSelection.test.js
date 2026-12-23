/**
 * Pemilihan laporan di chatStore berjalan asinkron (gabung room, lalu muat
 * pesan). Pengguna bisa menekan Kembali atau membuka laporan lain sebelum
 * selesai; hasil dari pemilihan yang sudah ditinggalkan harus diabaikan.
 */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import useChatStore from '../../src/stores/chatStore';
import chatApi from '../../src/services/chatApi';
import socketService from '../../src/services/socketService';

const REPORT_A = { id: 1, title: 'Laporan A' };
const REPORT_B = { id: 2, title: 'Laporan B' };

const messagesResponse = (...contents) => ({
  status: 'success',
  data: {
    messages: contents.map((content, i) => ({ id: `${content}-${i}`, content, senderId: 7 })),
    pagination: { page: 1, limit: 50, total: contents.length, totalPages: 1 },
  },
});

const deferred = () => {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
};

const contents = () => useChatStore.getState().messages.map((m) => m.content);

beforeEach(() => {
  sessionStorage.clear();
  useChatStore.setState({ currentReport: null, messages: [], reports: [REPORT_A, REPORT_B], isMessagesLoading: false, error: null });
  vi.spyOn(socketService, 'joinRoom').mockResolvedValue({ ok: true });
  vi.spyOn(chatApi, 'markMessagesAsRead').mockResolvedValue({ status: 'success' });
  vi.spyOn(chatApi, 'getUnreadCount').mockResolvedValue({ status: 'success', data: { unreadCount: 0 } });
});

afterEach(() => vi.restoreAllMocks());

describe('chatStore: pemilihan laporan yang ditinggalkan', () => {
  test('menutup percakapan saat masih bergabung ke room tidak membukanya lagi', async () => {
    const join = deferred();
    socketService.joinRoom.mockReturnValue(join.promise);
    vi.spyOn(chatApi, 'getMessages').mockResolvedValue(messagesResponse('pesan A'));

    const selecting = useChatStore.getState().selectReport(REPORT_A);
    useChatStore.getState().clearSelection();
    join.resolve({ ok: true });
    await selecting;

    expect(useChatStore.getState().currentReport).toBeNull();
    expect(contents()).toEqual([]);
  });

  test('menutup percakapan menghentikan indikator memuat', () => {
    vi.spyOn(chatApi, 'getMessages').mockReturnValue(new Promise(() => {}));

    useChatStore.getState().selectReport(REPORT_A);
    useChatStore.getState().clearSelection();

    expect(useChatStore.getState().isMessagesLoading).toBe(false);
  });

  test('pesan laporan sebelumnya yang datang terlambat tidak menimpa percakapan yang sedang dibuka', async () => {
    const slowA = deferred();
    vi.spyOn(chatApi, 'getMessages').mockImplementation((reportId) =>
      (reportId === REPORT_A.id ? slowA.promise : Promise.resolve(messagesResponse('pesan B'))));

    const selectingA = useChatStore.getState().selectReport(REPORT_A);
    await vi.waitFor(() => expect(chatApi.getMessages).toHaveBeenCalledWith(REPORT_A.id, 1, 50));
    await useChatStore.getState().selectReport(REPORT_B);
    slowA.resolve(messagesResponse('pesan A'));
    await selectingA;

    expect(useChatStore.getState().currentReport).toEqual(REPORT_B);
    expect(contents()).toEqual(['pesan B']);
  });

  test('selesainya pemilihan lama tidak mematikan indikator memuat percakapan baru', async () => {
    const slowA = deferred();
    vi.spyOn(chatApi, 'getMessages').mockImplementation((reportId) =>
      (reportId === REPORT_A.id ? slowA.promise : new Promise(() => {})));

    const selectingA = useChatStore.getState().selectReport(REPORT_A);
    await vi.waitFor(() => expect(chatApi.getMessages).toHaveBeenCalledWith(REPORT_A.id, 1, 50));
    useChatStore.getState().selectReport(REPORT_B);
    slowA.resolve(messagesResponse('pesan A'));
    await selectingA;

    expect(useChatStore.getState().isMessagesLoading).toBe(true);
  });
});
