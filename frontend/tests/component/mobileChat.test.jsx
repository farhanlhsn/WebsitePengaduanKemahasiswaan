/**
 * Chat di ponsel lewat halaman admin yang sebenarnya (daftar ⇄ percakapan
 * layar penuh). Hanya jaringan (REST & socket) yang dipalsukan.
 */
import React from "react";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import { page, userEvent } from "vitest/browser";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { ThemeProvider } from "@mui/material/styles";
import { getTheme } from "../../src/theme";
import AdminChatPage from "../../src/pages/admin/AdminChatPage";
import useAuthStore from "../../src/stores/authStore";
import useChatStore from "../../src/stores/chatStore";
import chatApi from "../../src/services/chatApi";
import socketService from "../../src/services/socketService";

const theme = getTheme("light");
const NOW = "2026-12-23T10:00:00.000Z";

const REPORT = {
  id: 1,
  registrationNumber: "AK/01/23122026",
  title: "AC kelas rusak",
  status: "PENDING",
  isAnonymous: false,
  user: { id: 7, name: "Budi", role: "MAHASISWA" },
  category: { id: 1, name: "Akademik" },
  lastMessage: null,
  unreadCount: 0,
};

const message = (attachments = []) => ({
  id: 10,
  content: "Mohon dicek",
  senderId: 7,
  reportId: 1,
  createdAt: NOW,
  replyToId: null,
  replyTo: null,
  sender: { id: 7, name: "Budi", role: "MAHASISWA" },
  attachments,
});

const messagesResponse = (messages) => ({
  status: "success",
  data: { messages, pagination: { page: 1, limit: 50, total: messages.length, totalPages: 1 } },
});

const listSearch = () => screen.queryByPlaceholderText("Cari laporan atau nama...");
const backButton = () => screen.queryByRole("button", { name: "Kembali ke daftar percakapan" });

const renderPage = () =>
  render(
    <ThemeProvider theme={theme}>
      <MemoryRouter>
        <AdminChatPage />
      </MemoryRouter>
    </ThemeProvider>
  );

beforeEach(async () => {
  await page.viewport(390, 844);
  sessionStorage.clear();
  useAuthStore.setState({ user: { id: 1, name: "Admin", role: "SUPERADMIN" } });
  useChatStore.setState({ reports: [], currentReport: null, messages: [], isMessagesLoading: false, error: null });
  vi.spyOn(socketService, "joinRoom").mockResolvedValue({ ok: true });
  vi.spyOn(chatApi, "getReportsWithMessages").mockResolvedValue({
    status: "success",
    data: { reports: [REPORT], pagination: { page: 1, limit: 20, total: 1, totalPages: 1 } },
  });
  vi.spyOn(chatApi, "markMessagesAsRead").mockResolvedValue({ status: "success" });
  vi.spyOn(chatApi, "getUnreadCount").mockResolvedValue({ status: "success", data: { unreadCount: 0 } });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

test("Kembali saat pesan masih dimuat tetap menampilkan daftar percakapan", async () => {
  let finishLoading;
  vi.spyOn(chatApi, "getMessages").mockReturnValue(new Promise((resolve) => { finishLoading = resolve; }));
  renderPage();

  await userEvent.click(await screen.findByText(REPORT.title));
  await waitFor(() => expect(backButton()).toBeInTheDocument());
  await userEvent.click(backButton());
  expect(listSearch()).toBeInTheDocument();

  finishLoading(messagesResponse([message()]));
  // Beri waktu bagi sisa proses pemilihan (tandai dibaca, callback) untuk selesai.
  await new Promise((resolve) => setTimeout(resolve, 150));

  expect(backButton()).not.toBeInTheDocument();
  expect(listSearch()).toBeInTheDocument();
  expect(sessionStorage.getItem("lastSelectedReportId")).toBeNull();
});

test.each([
  ["gambar", { id: 5, fileName: "foto.png", fileType: "image/png", filePath: "/uploads/chat/foto.png" }, ".download-overlay"],
  ["dokumen", { id: 6, fileName: "surat.pdf", fileType: "application/pdf", filePath: "/uploads/chat/surat.pdf" }, null],
])("mengetuk lampiran %s hanya membuka pratinjau, bukan menu pesan", async (_jenis, attachment, selector) => {
  vi.spyOn(chatApi, "getMessages").mockResolvedValue(messagesResponse([message([attachment])]));
  const { container } = renderPage();

  await userEvent.click(await screen.findByText(REPORT.title));
  await screen.findByText("Mohon dicek");
  await userEvent.click(selector ? container.querySelector(selector) : screen.getByText(attachment.fileName));

  expect(await screen.findByText("Preview File")).toBeInTheDocument();
  // hidden: menu di belakang dialog ditandai aria-hidden oleh modal di atasnya.
  expect(screen.queryByRole("menu", { hidden: true })).not.toBeInTheDocument();
});
