import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { buildDefaultSchema } from '../src/templates/defaultSchema';

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true });
}

async function download(page: Page, name: string) {
  const pending = page.waitForEvent('download');
  await button(page, name).click();
  const file = await pending;
  return readFile(await file.path(), 'utf8');
}

async function importFile(page: Page, name: string, text: string, trigger?: string) {
  const json = name.endsWith('.json');
  const chooser = page.waitForEvent('filechooser');
  await button(page, trigger ?? (json ? '导入 .json' : '导入 .md')).click();
  await (await chooser).setFiles({
    name,
    mimeType: json ? 'application/json' : 'text/markdown',
    buffer: Buffer.from(text),
  });
}

async function failNextFormSave(page: Page) {
  await page.evaluate(() => {
    const save = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === 'resumemd:schema') {
        Storage.prototype.setItem = save;
        throw new DOMException('存储空间不足', 'QuotaExceededError');
      }
      save.call(this, key, value);
    };
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto('./');
  await button(page, '我知道了').click();
});

test('升级后可以继续编辑旧简历，未修改的内容完整保留', async ({ page }) => {
  // 固定首次配置 Pages 时的存储格式，不能用新版默认模板生成这个样本。
  const old = JSON.parse(await readFile('tests/fixtures/pages-33cff9e.json', 'utf8'));
  const raw = JSON.stringify(old.schema, null, 2);
  await page.evaluate((data) => {
    for (const [key, value] of Object.entries(data)) localStorage.setItem(key, value);
  }, {
    'resumemd:mode': 'form',
    'resumemd:schema': raw,
    'resumemd:content': String(old.content),
    'resumemd:settings': JSON.stringify(old.settings),
  });
  await page.reload();
  await expect(page.getByLabel('姓名', { exact: true })).toHaveValue(old.schema.profile.name);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await button(page, '设置').click();
  for (const [key, value] of Object.entries(old.settings)) {
    await expect(page.locator(`#setting-${key}`)).toHaveValue(String(value));
  }
  await page.keyboard.press('Escape');
  await expect(page.locator('.resume-avatar')).toHaveJSProperty('naturalWidth', 1);
  await expect(page.locator('.resume')).toContainText('负责数据平台');
  await expect(page.locator('.resume')).toContainText('Python、SQL');
  expect(await page.evaluate(() => localStorage.getItem('resumemd:schema'))).toBe(raw);

  await page.getByLabel('姓名', { exact: true }).fill('陈雨晴');
  await page.reload();
  const expected = { ...old.schema, profile: { ...old.schema.profile, name: '陈雨晴' } };
  expect(JSON.parse(await download(page, '下载 .json'))).toEqual(expected);
  await page.getByRole('tab', { name: 'Markdown' }).click();
  expect(await download(page, '下载 .md')).toBe(old.content);
  await page.locator('.cm-content').press('End');
  await page.keyboard.insertText('然');
  await page.reload();
  expect(await download(page, '下载 .md')).toBe(old.content.replace('林安', '林安然'));
  await page.getByRole('tab', { name: '表单' }).click();
  expect(JSON.parse(await download(page, '下载 .json'))).toEqual(expected);
});

test('两种模式独立导入、保存和下载，拒绝格式错误的表单', async ({ page }) => {
  const markdown = '# 王明\n\n## 教育经历';
  await importFile(page, 'resume.md', markdown);
  await button(page, '导入').click();
  await page.getByRole('tab', { name: '表单' }).click();
  const schema = buildDefaultSchema();
  schema.profile.name = '陈晨';
  await importFile(page, 'resume.json', JSON.stringify(schema));
  await button(page, '导入').click();

  const invalid = { ...schema, sections: [schema.sections[0], schema.sections[0]] };
  await importFile(page, 'invalid.json', JSON.stringify(invalid));
  await expect(page.getByRole('dialog')).toContainText('ID 不能为空或重复');
  await page.keyboard.press('Escape');
  await button(page, '重置').click();
  await expect(button(page, '取消')).toBeFocused();
  await page.keyboard.press('Enter');
  await page.reload();
  await expect(page.locator('.resume h1')).toHaveText('陈晨');
  expect(JSON.parse(await download(page, '下载 .json'))).toEqual(schema);
  await page.getByRole('tab', { name: 'Markdown' }).click();
  expect(await download(page, '下载 .md')).toBe(markdown);
});

test('Markdown 只美化联系方式的间隔号，只有标记的列表横排', async ({ page }) => {
  const text = [
    '# 林安', '上海 · [作品集](https://example.com)', '> 研究 · 设计',
    '## 项目', '研发 · **交付**', '- 普通列表', '<!-- resume:columns -->', '1. 甲\n2. 乙',
  ].join('\n\n');
  await importFile(page, 'resume.md', text);
  await button(page, '导入').click();
  const resume = page.locator('.resume');
  await expect(resume.locator('h1 + p .resume-header-separator')).toHaveCount(1);
  await expect(resume.locator('blockquote')).toHaveText('研究 · 设计');
  await expect(resume.locator('h2 + p')).toHaveText('研发 · 交付');
  await expect(resume.locator('ul')).toHaveCSS('display', 'block');
  await expect(resume.locator('ol')).toHaveCSS('display', 'grid');
  await page.emulateMedia({ media: 'print' });
  await expect(resume.locator('.resume-header-separator')).toHaveCount(1);
  await expect(resume.locator('ol')).toHaveCSS('display', 'grid');
});

test('查看说明保留 Markdown 撤销记录，导入另一份简历后清空', async ({ page }) => {
  await importFile(page, 'first.md', '# 林安');
  await button(page, '导入').click();
  const editor = page.locator('.cm-content');
  await expect(editor).toHaveText('# 林安');
  await editor.press('End');
  await page.keyboard.insertText('然');
  await expect(page.locator('.resume h1')).toHaveText('林安然');
  await page.getByRole('tab', { name: '说明' }).click();
  await expect(editor).toBeHidden();
  await page.getByRole('tab', { name: '编辑', exact: true }).click();
  await editor.press('ControlOrMeta+z');
  await expect(page.locator('.resume h1')).toHaveText('林安');

  await importFile(page, 'second.md', '# 陈雨');
  await button(page, '导入').click();
  await expect(editor).toHaveText('# 陈雨');
  await editor.press('ControlOrMeta+z');
  expect(await download(page, '下载 .md')).toBe('# 陈雨');
});

test('导入、重置和载入其他标签页的表单后，撤销不能找回上一份简历的字段', async ({ page, context }) => {
  await page.getByRole('tab', { name: '表单' }).click();
  const schema = buildDefaultSchema();
  schema.profile.summary = '导入的简介';
  await importFile(page, 'resume.json', JSON.stringify(schema));
  await button(page, '导入').click();
  const summary = page.locator('.md-field .cm-content').first();
  await expect(summary).toHaveText(schema.profile.summary);
  await summary.press('ControlOrMeta+z');
  expect(JSON.parse(await download(page, '下载 .json'))).toEqual(schema);

  await button(page, '重置').click();
  await page.getByRole('dialog').getByRole('button', { name: '重置' }).click();
  await expect(summary).toHaveText(buildDefaultSchema().profile.summary);
  await summary.press('ControlOrMeta+z');
  await page.reload();
  await expect(summary).toHaveText(buildDefaultSchema().profile.summary);

  const other = await context.newPage();
  await other.goto('./');
  await importFile(other, 'resume.json', JSON.stringify(schema));
  await button(other, '导入').click();
  await button(page, '载入本地版本').click();
  await page.getByRole('dialog').getByRole('button', { name: '载入本地版本' }).click();
  await expect(summary).toHaveText(schema.profile.summary);
  await summary.press('ControlOrMeta+z');
  expect(JSON.parse(await download(page, '下载 .json'))).toEqual(schema);
});

test.describe('本地表单无法读取', () => {
  const raw = '  {"profile":{"name":"未完成的简历"\n';
  const backup = buildDefaultSchema();
  backup.profile.name = '陈晴';

  async function importBackup(page: Page) {
    await importFile(page, 'backup.json', JSON.stringify(backup), '导入简历');
    await expect(page.getByRole('dialog')).toContainText('backup.json');
    await expect(button(page, '取消')).toBeFocused();
  }

  test.beforeEach(async ({ page }) => {
    await page.evaluate((text) => {
      localStorage.setItem('resumemd:mode', 'form');
      localStorage.setItem('resumemd:schema', text);
    }, raw);
    await page.reload();
    await expect(page.getByRole('heading', { name: '暂时无法读取简历' })).toBeVisible();
  });

  test('无效文件、取消导入或取消重置后仍可下载原文', async ({ page }) => {
    await expect(button(page, '下载 .json')).toBeDisabled();
    await expect(button(page, '导出 PDF')).toBeDisabled();
    await importFile(page, 'broken.json', raw, '导入简历');
    await expect(page.getByRole('dialog')).toContainText('文件不是合法的 JSON');
    await page.keyboard.press('Escape');
    await importFile(page, 'wrong.json', '{}', '导入简历');
    await expect(page.getByRole('dialog')).toContainText('不符合当前的简历 JSON 格式');
    await page.keyboard.press('Escape');
    await importBackup(page);
    await button(page, '取消').click();
    await button(page, '放弃原始数据并重置').click();
    await expect(button(page, '取消')).toBeFocused();
    await page.keyboard.press('Enter');
    await page.reload();
    expect(await download(page, '下载原始数据')).toBe(raw);
  });

  test('小屏可直接导入备份，恢复前后 Markdown 可独立编辑和下载', async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 });
    await page.getByRole('tab', { name: 'Markdown' }).click();
    await button(page, '更多').click();
    await importFile(page, 'draft.md', '# 独立的草稿');
    await button(page, '导入').click();
    await page.getByRole('tab', { name: '表单' }).click();
    await importBackup(page);
    expect(await page.evaluate(() => localStorage.getItem('resumemd:schema'))).toBe(raw);
    await button(page, '导入').click();
    await expect(page.getByLabel('姓名', { exact: true })).toHaveValue(backup.profile.name);
    const stored = await page.evaluate(() => localStorage.getItem('resumemd:schema'));
    expect(JSON.parse(stored!)).toEqual(backup);
    await page.reload();
    expect(JSON.parse(await download(page, '下载 .json'))).toEqual(backup);
    await page.getByRole('tab', { name: 'Markdown' }).click();
    expect(await download(page, '下载 .md')).toBe('# 独立的草稿');
  });

  test('写入失败时原文仍在，刷新后可以重新导入', async ({ page }) => {
    await failNextFormSave(page);
    await importBackup(page);
    await button(page, '导入').click();
    await expect(page.getByRole('dialog')).toContainText('原始数据已保留');
    await page.keyboard.press('Escape');
    expect(await download(page, '下载原始数据')).toBe(raw);
    await page.reload();
    expect(await download(page, '下载原始数据')).toBe(raw);
    await importBackup(page);
    await button(page, '导入').click();
    await expect(page.locator('.resume h1')).toHaveText(backup.profile.name);
  });

  test('确认期间其他标签页重置，停止导入并保留本页原文', async ({ page, context }) => {
    await importBackup(page);
    const other = await context.newPage();
    await other.goto('./');
    await button(other, '放弃原始数据并重置').click();
    await button(other, '重置').click();
    await expect(other.getByLabel('姓名', { exact: true })).toBeEditable();
    await button(page, '导入').click();
    await expect(button(page, '载入本地版本')).toBeVisible();
    await expect(button(page, '导入简历')).toHaveCount(0);
    expect(await page.evaluate(() => localStorage.getItem('resumemd:schema'))).toBeNull();
    expect(await download(page, '下载原始数据')).toBe(raw);
    await button(page, '载入本地版本').click();
    await page.getByRole('dialog').getByRole('button', { name: '载入本地版本' }).click();
    await expect(page.getByRole('alert')).toHaveCount(0);
    await expect(page.getByLabel('姓名', { exact: true })).toBeEditable();
  });
});

test('自动保存失败后可以备份和重试，模式、主题色和排版仍能恢复', async ({ page }) => {
  await page.getByRole('tab', { name: '表单' }).click();
  await button(page, '主题色 青墨').click();
  await button(page, '设置').click();
  await page.getByLabel('正文字号').press('ArrowRight');
  await page.keyboard.press('Escape');
  await failNextFormSave(page);
  await page.getByPlaceholder('XXX', { exact: true }).fill('待保存');
  await expect(button(page, '重试保存')).toBeVisible();
  expect(JSON.parse(await download(page, '备份表单')).profile.name).toBe('待保存');
  await button(page, '重试保存').click();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await page.reload();
  await expect(page.getByPlaceholder('XXX', { exact: true })).toHaveValue('待保存');
  await expect(button(page, '主题色 青墨')).toHaveClass(/active/);
  await expect(page.locator('.resume')).toHaveCSS('font-size', '14.5px');
});

test('排版设置异常不阻塞编辑，只有无效选项恢复默认', async ({ page }) => {
  await page.evaluate(() => {
    localStorage.setItem('resumemd:content', '# 独立的简历');
    localStorage.setItem('resumemd:settings', '{');
  });
  await page.reload();
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.resume')).toHaveCSS('font-size', '14px');
  await page.evaluate(() => {
    localStorage.setItem('resumemd:settings', JSON.stringify({ bodyFontSize: 99, sectionGap: 38 }));
  });
  await page.reload();
  await button(page, '设置').click();
  await expect(page.getByLabel('正文字号')).toHaveValue('14');
  await expect(page.getByLabel('块之间间距')).toHaveValue('38');
  await page.getByLabel('正文字号').press('ArrowRight');
  await page.reload();
  await expect(page.locator('.resume')).toHaveCSS('font-size', '14.5px');
  expect(await download(page, '下载 .md')).toBe('# 独立的简历');
});

test('编辑表单 Markdown 时保留刚改过的姓名、条目标题和顺序', async ({ page }) => {
  await page.getByRole('tab', { name: '表单' }).click();
  await page.getByLabel('姓名', { exact: true }).fill('林安');
  const summary = page.locator('.md-field .cm-content').first();
  await summary.press('Home');
  await page.keyboard.insertText('简介更新');
  const items = page.locator('.section-card').nth(1).locator('.item-card');
  await items.first().getByLabel('标题（公司/学校/项目名）').fill('新公司');
  await items.first().getByRole('button', { name: '下移' }).click();
  await items.last().locator('.cm-content').press('Home');
  await page.keyboard.insertText('经历更新');
  await page.reload();
  const saved = JSON.parse(await download(page, '下载 .json'));
  expect(saved.profile.name).toBe('林安');
  expect(saved.profile.summary).toContain('简介更新');
  expect(saved.sections[1].items[1].title).toBe('新公司');
  expect(saved.sections[1].items[1].description).toContain('经历更新');
});

test('头部信息可换行和排序，移空一行后保留全部信息', async ({ page }) => {
  await page.getByRole('tab', { name: '表单' }).click();
  await button(page, '设置').click();
  await button(page, '移到下一行 GitHub').click();
  await expect(button(page, '移到下一行 GitHub')).toBeDisabled();
  await button(page, '前移 电话').click();
  await button(page, '移到上一行 地点').click();
  await page.reload();
  const { headerItems, headerRows } = JSON.parse(await download(page, '下载 .json')).profile;
  const [email, phone, github, city] = headerItems;
  expect(headerRows).toEqual([[phone.id, email.id, city.id], [github.id]]);
});

test('表单链接缺少协议时提示并保留原文，预览和打印只显示文字', async ({ page }) => {
  await page.getByRole('tab', { name: '表单' }).click();
  const address = page.getByLabel('链接地址');
  const link = page.getByRole('link', { name: 'github.com/username' });
  await address.fill('github.com/ming');
  await page.reload();
  await expect(address).toHaveValue('github.com/ming');
  await expect(address).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText(/请填写完整.*地址/)).toBeVisible();
  await expect(page.locator('.resume')).toContainText('github.com/username');
  await expect(link).toHaveCount(0);
  await page.emulateMedia({ media: 'print' });
  await expect(link).toHaveCount(0);
  await page.emulateMedia({ media: 'screen' });
  await address.fill('https://invalid host');
  await expect(link).toHaveCount(0);
  for (const value of ['https://github.com/ming', 'http://example.com', 'mailto:ming@example.com', 'tel:12345']) {
    await address.fill(value);
    await expect(link).toHaveAttribute('href', value);
  }
});

test('链接改为文本后，预览、本地保存和下载均不再包含旧地址', async ({ page }) => {
  await page.getByRole('tab', { name: '表单' }).click();
  const address = 'https://example.com/old-address';
  const card = page.locator('.header-item-card').first();
  await card.getByLabel('头部信息类型').selectOption('link');
  await card.getByLabel('链接地址').fill(address);
  await card.getByLabel('头部信息内容').fill('我的作品');
  await expect(page.getByRole('link', { name: '我的作品' })).toHaveAttribute('href', address);
  await card.getByLabel('头部信息类型').selectOption('text');
  await expect(page.getByRole('link', { name: '我的作品' })).toHaveCount(0);
  await expect(page.locator('.resume')).toContainText('我的作品');
  expect(await download(page, '下载 .json')).not.toContain(address);
  await page.reload();
  const raw = await page.evaluate(() => localStorage.getItem('resumemd:schema'));
  expect(raw).toContain('我的作品');
  expect(raw).not.toContain(address);
  await card.getByLabel('头部信息类型').selectOption('link');
  await expect(card.getByLabel('链接地址')).toHaveValue('');
});

test('确认删除区块时保留弹窗打开期间处理完成的头像', async ({ page }) => {
  await page.getByRole('tab', { name: '表单' }).click();
  const remove = button(page, '删除区块');
  const count = await remove.count();
  // 在同一个事件循环内触发上传和删除，保证弹窗先于图片解码完成。
  await page.locator('.avatar-editor input').evaluate(async (input: HTMLInputElement) => {
    const canvas = document.createElement('canvas');
    const png = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
    if (!png) throw new Error('测试头像生成失败');
    const data = new DataTransfer();
    data.items.add(new File([png], 'avatar.png', { type: 'image/png' }));
    input.files = data.files;
    input.dispatchEvent(new Event('change', { bubbles: true }));
    document.querySelector<HTMLButtonElement>('[aria-label="删除区块"]')!.click();
  });
  const avatar = page.locator('img.resume-avatar');
  await expect(avatar).toHaveAttribute('src', /^data:image\/jpeg;base64,/);
  const src = await avatar.getAttribute('src');
  await button(page, '删除').click();
  await expect(remove).toHaveCount(count - 1);
  await page.reload();
  await expect(remove).toHaveCount(count - 1);
  expect(await avatar.getAttribute('src')).toBe(src);
});

test('外部图片逐张确认，未加载的图片不参与打印', async ({ page }) => {
  const requests: string[] = [];
  await page.route('https://images.example.test/**', async (route) => {
    requests.push(route.request().url());
    await route.fulfill({
      contentType: 'image/svg+xml',
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"/>',
    });
  });
  const text = '![头像](https://images.example.test/me.png)\n\n# 李林\n\n![作品](https://images.example.test/work.png)';
  await importFile(page, 'resume.md', text);
  await button(page, '导入').click();
  await expect(page.locator('.external-image')).toHaveCount(2);
  expect(requests).toEqual([]);
  await page.getByRole('button', { name: /加载外部头像/ }).click();
  await expect(page.locator('img.resume-avatar')).toHaveJSProperty('naturalWidth', 20);
  expect(requests).toEqual(['https://images.example.test/me.png']);
  expect(await download(page, '下载 .md')).toBe(text);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.external-image')).toBeHidden();
  await expect(page.locator('img.resume-avatar')).toBeVisible();
});

test('小屏可以切换预览，从编辑页打印也只显示简历', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await expect(page.locator('.panel-preview')).toBeHidden();
  await button(page, '更多').click();
  await expect(button(page, '导入 .md')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(button(page, '更多')).toBeFocused();
  await button(page, '预览简历').click();
  await expect(page.locator('.resume h1')).toBeVisible();
  await expect(page.locator('.panel-editor')).toBeHidden();
  await button(page, '返回编辑').click();
  await page.getByRole('tab', { name: '表单' }).click();
  await page.getByPlaceholder('XXX', { exact: true }).fill('测试姓名');
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.panel-editor')).toBeHidden();
  await expect(page.locator('.resume h1')).toBeVisible();
  await expect(page.locator('.resume h1')).toHaveText('测试姓名');
});
