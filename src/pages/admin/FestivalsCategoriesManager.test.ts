import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import esbuild from 'esbuild';
import type { FestivalEvent, StaffAccount } from '../../types.ts';

type PayloadFn = (params: {
  editing: Partial<FestivalEvent>;
  currentUser: Pick<StaffAccount, 'uid' | 'role'>;
  originalEvent?: FestivalEvent;
}) => { isNew: boolean; payload: Record<string, unknown> };

async function loadRealBuildFestivalEventPayload(): Promise<PayloadFn> {
  const entry = path.resolve(process.cwd(), 'src/pages/admin/FestivalsCategoriesManager.tsx');
  const stubPlugin: esbuild.Plugin = {
    name: 'stub-browser-deps',
    setup(build) {
      build.onResolve(
        { filter: /^(react|lucide-react|.*\/lib\/db\.ts|.*\/lib\/errorMessages\.ts|.*\/lib\/uploadClient\.ts|.*\/lib\/richText\.ts|.*\/components\/ConfirmModal\.tsx|.*\/components\/RichTextEditor\.tsx)$/ },
        (args) => ({ path: args.path, namespace: 'stub' }),
      );
      build.onLoad({ filter: /.*/, namespace: 'stub' }, (args) => {
        if (args.path === 'react') {
          return { contents: 'export default {}; export const useEffect = () => {}; export const useState = () => [null, () => {}];', loader: 'js' };
        }
        if (args.path === 'lucide-react') {
          return { contents: 'export const Edit3 = () => null; export const Plus = () => null; export const Save = () => null; export const Trash2 = () => null; export const Upload = () => null;', loader: 'js' };
        }
        if (args.path.endsWith('/lib/db.ts')) {
          return {
            contents: `
              export const deleteDocumentById = async () => {};
              export const fetchAllStaffCollection = async () => [];
              export const generateDocId = () => 'ev_test';
              export const logActivitySafe = async () => {};
              export const saveDocumentWithId = async () => {};
              export const slugifyVi = (s) => s;
            `,
            loader: 'js',
          };
        }
        if (args.path.endsWith('/lib/errorMessages.ts')) {
          return { contents: 'export const formatDateOnlyVi = (s) => s; export const toVietnameseError = (e, f) => f;', loader: 'js' };
        }
        if (args.path.endsWith('/lib/uploadClient.ts')) {
          return { contents: 'export const uploadStaffFile = async () => ({});', loader: 'js' };
        }
        if (args.path.endsWith('/lib/richText.ts')) {
          return { contents: 'export const sanitizeRichHtml = (s) => s;', loader: 'js' };
        }
        if (args.path.endsWith('/components/ConfirmModal.tsx')) {
          return { contents: 'export const ConfirmModal = () => null;', loader: 'js' };
        }
        if (args.path.endsWith('/components/RichTextEditor.tsx')) {
          return { contents: 'export const RichTextEditor = () => null;', loader: 'js' };
        }
        return { contents: 'export default {};', loader: 'js' };
      });
    },
  };

  const result = await esbuild.build({
    entryPoints: [entry],
    bundle: true,
    platform: 'node',
    format: 'esm',
    write: false,
    jsx: 'automatic',
    plugins: [stubPlugin],
  });

  const code = result.outputFiles[0].text;
  const dataUrl = `data:text/javascript;base64,${Buffer.from(code, 'utf8').toString('base64')}`;
  const mod = await import(dataUrl);
  return mod.buildFestivalEventPayload as PayloadFn;
}

const samplePublishedEvent: FestivalEvent = {
  id: 'ev_pub_1',
  title: '  Lễ cúng Thượng điền 2026  ',
  year: 2026,
  eventDate: ' 2026-12-23 ',
  lunarDate: ' 15-17/11 AL ',
  timeRange: ' 07:00 - 20:00 ',
  location: ' Đình Thần Mỹ Thọ, Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp ',
  program: '<p>Lễ khai mạc</p>',
  content: '<p>Nội dung gốc</p>',
  coverImageUrl: ' https://dinhthanmytho-dotcom.github.io/dinh-than-my-tho-media/public/uploads/test.png ',
  status: 'upcoming',
  isPublished: true,
  createdByUid: 'uid_creator',
};

const sampleDraftEvent: FestivalEvent = {
  ...samplePublishedEvent,
  id: 'ev_draft_1',
  isPublished: false,
};

const editorUser = { uid: 'uid_editor', role: 'editor' as const };
const mgmtUser = { uid: 'uid_mgmt', role: 'management_board' as const };
const adminUser = { uid: 'uid_admin', role: 'super_admin' as const };

test('Case 1: Editor edits title of published event -> isPublished stays true', async () => {
  const buildPayload = await loadRealBuildFestivalEventPayload();
  const { isNew, payload } = buildPayload({
    editing: { ...samplePublishedEvent, title: 'Tiêu đề cập nhật', isPublished: false },
    currentUser: editorUser,
    originalEvent: samplePublishedEvent,
  });
  assert.equal(isNew, false);
  assert.equal(payload.title, 'Tiêu đề cập nhật');
  assert.equal(payload.isPublished, true);
  assert.equal('createdByUid' in payload, false);
});

test('Case 2: Editor edits content of published event -> isPublished stays true', async () => {
  const buildPayload = await loadRealBuildFestivalEventPayload();
  const { isNew, payload } = buildPayload({
    editing: { ...samplePublishedEvent, content: '<p>Nội dung đã biên tập</p>' },
    currentUser: editorUser,
    originalEvent: samplePublishedEvent,
  });
  assert.equal(isNew, false);
  assert.equal(payload.content, '<p>Nội dung đã biên tập</p>');
  assert.equal(payload.isPublished, true);
});

test('Case 3: Editor edits draft event -> isPublished stays false (even if client state says true)', async () => {
  const buildPayload = await loadRealBuildFestivalEventPayload();
  const { isNew, payload } = buildPayload({
    editing: { ...sampleDraftEvent, title: 'Bản nháp sửa lại', isPublished: true },
    currentUser: editorUser,
    originalEvent: sampleDraftEvent,
  });
  assert.equal(isNew, false);
  assert.equal(payload.title, 'Bản nháp sửa lại');
  assert.equal(payload.isPublished, false);
});

test('Case 4: Management Board can toggle isPublished both directions', async () => {
  const buildPayload = await loadRealBuildFestivalEventPayload();
  const publish = buildPayload({
    editing: { ...sampleDraftEvent, isPublished: true },
    currentUser: mgmtUser,
    originalEvent: sampleDraftEvent,
  });
  assert.equal(publish.isNew, false);
  assert.equal(publish.payload.isPublished, true);

  const unpublish = buildPayload({
    editing: { ...samplePublishedEvent, isPublished: false },
    currentUser: mgmtUser,
    originalEvent: samplePublishedEvent,
  });
  assert.equal(unpublish.isNew, false);
  assert.equal(unpublish.payload.isPublished, false);
});

test('Case 5: Super Admin can toggle isPublished both directions', async () => {
  const buildPayload = await loadRealBuildFestivalEventPayload();
  const publish = buildPayload({
    editing: { ...sampleDraftEvent, isPublished: true },
    currentUser: adminUser,
    originalEvent: sampleDraftEvent,
  });
  assert.equal(publish.isNew, false);
  assert.equal(publish.payload.isPublished, true);

  const unpublish = buildPayload({
    editing: { ...samplePublishedEvent, isPublished: false },
    currentUser: adminUser,
    originalEvent: samplePublishedEvent,
  });
  assert.equal(unpublish.isNew, false);
  assert.equal(unpublish.payload.isPublished, false);
});

test('Case 6: Creating a new event keeps default publish policy (false for editor, selectable for management/admin)', async () => {
  const buildPayload = await loadRealBuildFestivalEventPayload();
  const draftNew: Partial<FestivalEvent> = {
    title: 'Sự kiện mới',
    year: 2027,
    eventDate: '2027-01-15',
    location: 'Đình Thần Mỹ Thọ',
    status: 'upcoming',
    isPublished: false,
  };

  const editorDefault = buildPayload({ editing: draftNew, currentUser: editorUser });
  assert.equal(editorDefault.isNew, true);
  assert.equal(editorDefault.payload.isPublished, false);
  assert.equal(editorDefault.payload.createdByUid, editorUser.uid);

  const editorForcedTrue = buildPayload({
    editing: { ...draftNew, isPublished: true },
    currentUser: editorUser,
  });
  assert.equal(editorForcedTrue.isNew, true);
  assert.equal(editorForcedTrue.payload.isPublished, false);

  const mgmtDefault = buildPayload({ editing: draftNew, currentUser: mgmtUser });
  assert.equal(mgmtDefault.isNew, true);
  assert.equal(mgmtDefault.payload.isPublished, false);

  const adminPublishNew = buildPayload({
    editing: { ...draftNew, isPublished: true },
    currentUser: adminUser,
  });
  assert.equal(adminPublishNew.isNew, true);
  assert.equal(adminPublishNew.payload.isPublished, true);
});

test('Case 7: All other event fields are preserved, trimmed, and sanitized without data loss', async () => {
  const buildPayload = await loadRealBuildFestivalEventPayload();
  const { payload } = buildPayload({
    editing: samplePublishedEvent,
    currentUser: editorUser,
    originalEvent: samplePublishedEvent,
  });
  assert.deepEqual(payload, {
    title: 'Lễ cúng Thượng điền 2026',
    year: 2026,
    eventDate: '2026-12-23',
    lunarDate: '15-17/11 AL',
    timeRange: '07:00 - 20:00',
    location: 'Đình Thần Mỹ Thọ, Ấp Mỹ Thuận, xã Mỹ Thọ, tỉnh Đồng Tháp',
    program: '<p>Lễ khai mạc</p>',
    content: '<p>Nội dung gốc</p>',
    coverImageUrl: 'https://dinhthanmytho-dotcom.github.io/dinh-than-my-tho-media/public/uploads/test.png',
    status: 'upcoming',
    isPublished: true,
  });
});
