import { test, expect, type Page } from '@playwright/test';

async function signUp(page: Page, name = 'Bạn Demo') {
  const email = `${crypto.randomUUID()}@example.com`;
  await page.goto('/');
  await page.getByRole('button', { name: 'Tạo tài khoản', exact: true }).click();
  await page.getByLabel('Tên hiển thị').fill(name);
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Demo-password-123!');
  await page.getByLabel('Xác nhận mật khẩu').fill('Demo-password-123!');
  await page.getByRole('button', { name: 'Đăng ký', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Chào mừng/ })).toBeVisible();
  return email;
}

test('registration opens the web app without a demo shortcut or API requests', async ({ page }) => {
  const apiRequests: string[] = [];
  page.on('request', (request) => { if (new URL(request.url()).pathname.startsWith('/api/')) apiRequests.push(request.url()); });
  await page.route('**/api/**', (route) => route.abort());
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'Vào xem bản demo', exact: true })).toHaveCount(0);
  await signUp(page);
  await page.getByRole('button', { name: 'Thêm công việc', exact: true }).click();
  await page.getByLabel('Tiêu đề').fill('Công việc trên trình duyệt');
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await expect(page.getByRole('region', { name: 'Danh sách công việc', exact: true }).getByRole('heading', { name: 'Công việc trên trình duyệt' })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Chào mừng/ })).toBeVisible();
  expect(apiRequests).toEqual([]);
});

test('registration, persistent task CRUD, search and logout work in the browser', async ({ page }) => {
  await signUp(page);
  const list = page.getByRole('region', { name: 'Danh sách công việc', exact: true });
  await page.getByRole('button', { name: 'Thêm công việc', exact: true }).click();
  await page.getByLabel('Tiêu đề').fill('  Chuẩn bị giao diện  ');
  await page.getByLabel('Mô tả').fill('Kiểm tra bản WEB');
  await page.getByLabel('Ngày đến hạn').fill('2020-01-01');
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await expect(list.getByRole('heading', { name: 'Chuẩn bị giao diện', exact: true })).toBeVisible();
  await page.reload();
  await page.getByLabel('Tìm công việc').fill('bản web');
  await expect(list.getByRole('heading', { name: 'Chuẩn bị giao diện', exact: true })).toBeVisible();
  await page.getByLabel('Lọc theo hạn').selectOption('overdue');
  await list.getByRole('button', { name: 'Hoàn thành Chuẩn bị giao diện' }).click();
  await expect(list.getByRole('heading', { name: 'Chuẩn bị giao diện', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Bỏ lọc', exact: true }).click();
  await page.getByLabel('Lọc theo trạng thái').selectOption('done');
  await list.getByRole('button', { name: 'Sửa Chuẩn bị giao diện' }).click();
  await page.getByLabel('Tiêu đề').fill('Đã sửa trên web');
  await page.getByLabel('Ngày đến hạn').fill('');
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await list.getByRole('button', { name: 'Xóa Đã sửa trên web' }).click();
  await page.getByRole('button', { name: 'Xác nhận xóa' }).click();
  await expect(list.getByRole('heading', { name: 'Đã sửa trên web' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Đăng nhập', exact: true })).toBeVisible();
});

test('demo accounts show separate task lists without storing plaintext passwords', async ({ page }) => {
  await signUp(page, 'Người A');
  await page.getByRole('button', { name: 'Thêm công việc', exact: true }).click();
  await page.getByLabel('Tiêu đề').fill('Chỉ thuộc A');
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await signUp(page, 'Người B');
  await expect(page.getByRole('heading', { name: 'Chỉ thuộc A' })).toHaveCount(0);
  const persisted = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  expect(persisted).not.toContain('Demo-password-123!');
});

test('mobile form supports keyboard focus and Escape without overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await signUp(page);
  const trigger = page.getByRole('button', { name: 'Thêm công việc', exact: true });
  await trigger.click();
  await expect(page.getByLabel('Tiêu đề')).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(trigger).toBeFocused();
});

test('demo signin validates credentials and respects the remember checkbox', async ({ page, context }) => {
  const email = await signUp(page);
  await page.getByRole('button', { name: 'Đăng xuất', exact: true }).click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Incorrect-password');
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('không đúng');
  await page.getByLabel('Mật khẩu', { exact: true }).fill('Demo-password-123!');
  await page.getByLabel('Ghi nhớ đăng nhập').uncheck();
  await page.getByRole('button', { name: 'Đăng nhập', exact: true }).click();
  await expect(page.getByRole('heading', { name: /Chào mừng/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('heading', { name: /Chào mừng/ })).toBeVisible();
  const secondTab = await context.newPage();
  await secondTab.goto('/');
  await expect(secondTab.getByRole('heading', { name: 'Đăng nhập', exact: true })).toBeVisible();
});

test('a storage write failure keeps the task form and does not claim success', async ({ page }) => {
  await signUp(page);
  await page.getByRole('button', { name: 'Thêm công việc', exact: true }).click();
  await page.getByLabel('Tiêu đề').fill('Công việc chưa lưu');
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'cloudtask.demo.data.v1') throw new DOMException('Storage full', 'QuotaExceededError');
      original.call(this, key, value);
    };
  });
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Không lưu được');
  await expect(page.getByLabel('Tiêu đề')).toHaveValue('Công việc chưa lưu');
  await page.reload();
  await expect(page.getByRole('region', { name: 'Danh sách công việc', exact: true }).getByRole('heading', { name: 'Công việc chưa lưu' })).toHaveCount(0);
});

test('a storage read failure preserves the signed-in task draft and retry succeeds', async ({ page }) => {
  await signUp(page);
  await page.getByRole('button', { name: 'Thêm công việc', exact: true }).click();
  await page.getByLabel('Tiêu đề').fill('Giữ bản nháp khi đọc lỗi');
  await page.evaluate(() => {
    const original = Storage.prototype.getItem;
    Storage.prototype.getItem = function (key) {
      if (key === 'cloudtask.demo.data.v1') throw new DOMException('Storage blocked', 'SecurityError');
      return original.call(this, key);
    };
    Object.assign(window, { restoreDemoStorageRead: () => { Storage.prototype.getItem = original; } });
  });
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Không đọc được');
  await expect(page.getByLabel('Tiêu đề')).toHaveValue('Giữ bản nháp khi đọc lỗi');
  await page.evaluate(() => (window as unknown as { restoreDemoStorageRead: () => void }).restoreDemoStorageRead());
  await page.getByRole('button', { name: 'Lưu công việc' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Danh sách công việc', exact: true }).getByRole('heading', { name: 'Giữ bản nháp khi đọc lỗi' })).toBeVisible();
});
