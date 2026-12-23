import { expect, test } from '../../fixtures/test';
import { DEEPSEEK, PROMPTS, UI } from '../../data/test-data';
import { seedAppState } from '../../support/storage';

test.describe('[REG] 结果区状态', { tag: ['@regression', '@p2'] }, () => {
  test('[REG-10] 截断结果给出警告', async ({ app, api }) => {
    await seedAppState(app.page, {
      settings: {
        modelId: 'deepseek-flash',
        apiKey: DEEPSEEK.apiKey,
      },
    });
    await app.expectStatus(UI.zh.statusReady);
    await api.success({ text: DEEPSEEK.truncatedText, truncated: true });

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();
    await expect(app.truncatedWarning).toBeVisible();
    await expect(app.truncatedWarning).toHaveText('结果可能被截断（达到输出上限）。');
    await expect(app.reasoning).toHaveCount(0);
  });

  test('[REG-11] 关闭深度思考时不展示思考过程', async ({ app }) => {
    await seedAppState(app.page, { settings: { modelId: 'mock', thinking: false } });

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();
    await expect(app.reasoning).toHaveCount(0);
    await expect(app.saveStatus).toHaveAttribute('data-status', 'saved');
    await app.openHistorySheet();
    await expect(app.historySheet.items.first()).not.toContainText('思考');
    await app.closeHistorySheet();
  });

  test('[REG-12] 结果可在 Markdown 预览与原始文本间切换', async ({ app, api }) => {
    await seedAppState(app.page, {
      settings: {
        modelId: 'deepseek-flash',
        apiKey: DEEPSEEK.apiKey,
      },
    });
    await app.expectStatus(UI.zh.statusReady);

    const markdown = [
      '# 优化目标',
      '',
      '参考 https://example.com/docs、[文档](https://example.com/guide) 与 <https://api-docs.deepseek.com/>。',
      '',
      '- 保留事实',
      '- 语气克制',
    ].join('\n');
    await api.success({ text: markdown });

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();

    await expect(app.resultPreview).toBeVisible();
    await expect(app.resultPreview.getByRole('heading', { level: 1 })).toHaveText('优化目标');
    await expect(app.resultListItems).toHaveCount(2);
    await expect(app.resultPreview).not.toContainText('# 优化目标');

    const links = app.resultPreview.getByRole('link');
    await expect(links).toHaveCount(3);
    await expect(links.nth(0)).toHaveText('https://example.com/docs');
    await expect(links.nth(0)).toHaveAttribute('href', 'https://example.com/docs');
    await expect(links.nth(1)).toHaveText('文档');
    await expect(links.nth(1)).toHaveAttribute('href', 'https://example.com/guide');
    await expect(links.nth(2)).toHaveText('https://api-docs.deepseek.com/');
    await expect(links.nth(2)).toHaveAttribute('href', 'https://api-docs.deepseek.com/');

    await expect(app.resultText).toBeHidden();

    await app.viewRaw.click();
    await expect(app.resultText).toBeVisible();
    await expect(app.resultText).toContainText('# 优化目标');
    await expect(app.resultPreview).toBeHidden();
    await expect(app.viewRaw).toHaveAttribute('aria-pressed', 'true');

    await app.viewPreview.click();
    await expect(app.resultPreview).toBeVisible();
    await expect(app.resultText).toBeHidden();
    await expect(app.viewPreview).toHaveAttribute('aria-pressed', 'true');
  });

  test('[REG-13] 代码块按语言展示名称并完成语法高亮', async ({ app, api, page }) => {
    await seedAppState(app.page, {
      settings: {
        modelId: 'deepseek-flash',
        apiKey: DEEPSEEK.apiKey,
      },
    });
    await app.expectStatus(UI.zh.statusReady);

    await api.success({
      text: [
        '```sql',
        'SELECT id, name FROM users WHERE active = true;',
        '```',
        '',
        '```js',
        'const count = 42;',
        'console.log(count);',
        '```',
        '',
        '```json',
        '{"ok": true, "count": 42}',
        '```',
      ].join('\n'),
    });

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();

    await expect(app.codeBlocks).toHaveCount(3);
    await expect(app.codeLanguages).toHaveText(['SQL', 'JavaScript', 'JSON']);
    await expect(app.codeBlocks.nth(0)).toHaveAttribute('data-highlighted', 'true');
    await expect(app.codeBlocks.nth(1)).toHaveAttribute('data-highlighted', 'true');
    await expect(app.codeBlocks.nth(2)).toHaveAttribute('data-highlighted', 'true');
    await expect(app.codeTokens.first()).toBeVisible();
  });

  test('[REG-14] 四级围栏保留内部 SQL/JS 代码块源码并可原样复制', async ({ app, api, page }) => {
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await seedAppState(app.page, {
      settings: {
        modelId: 'deepseek-flash',
        apiKey: DEEPSEEK.apiKey,
      },
    });
    await app.expectStatus(UI.zh.statusReady);

    const source = [
      '```sql',
      'SELECT * FROM users;',
      '```',
      '',
      '```js',
      'const html = \'<div class="demo">\' + "\\t";',
      'console.log(html);',
      '```',
    ].join('\n');
    const markdown = ['````markdown', source, '````'].join('\n');
    await api.success({ text: markdown });

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();

    await expect(app.codeBlocks).toHaveCount(1);
    await expect(app.codeLanguages).toHaveText(['Markdown']);
    await expect(app.codeSources.first()).toHaveText(source);
    await expect(app.codeSources.first()).toContainText('```sql');
    await expect(app.codeSources.first()).toContainText('```js');
    await expect(app.resultHeadings).toHaveCount(0);

    await app.codeCopyButtons.first().click();
    await expect(app.codeCopyButtons.first()).toHaveText(/已复制/);
    const clipboard = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboard.replace(/\r\n/g, '\n')).toBe(source);
  });

  test('[REG-15] 五级围栏内嵌四级围栏仍按源码展示', async ({ app, api }) => {
    await seedAppState(app.page, {
      settings: {
        modelId: 'deepseek-flash',
        apiKey: DEEPSEEK.apiKey,
      },
    });
    await app.expectStatus(UI.zh.statusReady);

    const inner = ['````markdown', '```sql', 'SELECT 1;', '```', '````'].join('\n');
    const markdown = ['`````md', inner, '`````'].join('\n');
    await api.success({ text: markdown });

    await app.optimize(PROMPTS.expression);
    await app.expectSuccess();

    await expect(app.codeBlocks).toHaveCount(1);
    await expect(app.codeLanguages).toHaveText(['Markdown']);
    await expect(app.codeSources.first()).toHaveText(inner);
  });

  test('[REG-16] 流式未闭合代码块不破坏结果结构', async ({ app, api }) => {
    const text = [
      '说明：',
      '',
      '```js',
      'const a = 1;',
      '',
      'const b = 2;',
      '// still streaming',
    ].join('\n');
    // Install the in-page streaming fetch before the first navigation.
    await api.streamSuccess({ text, chunkDelayMs: 150 });
    await seedAppState(app.page, {
      settings: {
        modelId: 'deepseek-flash',
        apiKey: DEEPSEEK.apiKey,
      },
    });
    await app.expectStatus(UI.zh.statusReady);

    await app.optimize(PROMPTS.expression);

    // Live output is plain text: even an unclosed fence is not parsed or
    // highlighted during streaming. The final response renders as Markdown.
    await expect(app.resultLoading).toBeVisible();
    await expect(app.streamText).toBeVisible();
    await expect(app.streamText).toContainText('```js');
    await expect(app.streamText).toContainText('const a = 1;');
    await expect(app.streamCodeBlocks).toHaveCount(0);

    await app.expectSuccess();

    await expect(app.resultPreview).toBeVisible();
    await expect(app.resultPreview).toContainText('说明：');
    await expect(app.codeBlocks).toHaveCount(1);
    await expect(app.codeLanguages).toHaveText(['JavaScript']);
    await expect(app.codeSources.first()).toHaveText(
      ['const a = 1;', '', 'const b = 2;', '// still streaming'].join('\n'),
    );
  });
});
