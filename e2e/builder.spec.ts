import { test, expect } from '@playwright/test'
import { signIn } from './helpers'

test.describe('builder', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page)
  })

  test('renders the palette and canvas for an authenticated user', async ({ page }) => {
    await page.goto('/builder')
    await expect(page.getByRole('heading', { name: 'Builder' })).toBeVisible()
    await expect(page.getByText('Blocks', { exact: true })).toBeVisible()
    await expect(page.getByText('Canvas', { exact: true })).toBeVisible()
    // The default plan exposes the text block in the palette.
    await expect(page.getByText('Text', { exact: true })).toBeVisible()
  })

  test('opens the live preview overlay', async ({ page }) => {
    await page.goto('/builder')
    await page.getByRole('button', { name: 'Preview' }).click()
    await expect(page.getByRole('button', { name: 'Close' })).toBeVisible()
  })

  test('previews the page at each breakpoint', async ({ page }) => {
    await page.goto('/builder')
    await page.getByRole('button', { name: 'Preview' }).click()
    const mobile = page.getByRole('button', { name: 'mobile', exact: true })
    await mobile.click()
    await expect(mobile).toHaveAttribute('aria-pressed', 'true')
  })

  test('edits a block directly on the canvas', async ({ page }) => {
    await page.goto('/builder')

    await page.getByRole('button', { name: 'Add Text block' }).focus()
    await page.keyboard.press('Enter')

    // The freshly added block is selected; double-clicking it starts inline editing.
    const canvas = page.getByRole('region', { name: 'Canvas' })
    await canvas.getByRole('button', { name: 'Select text block', pressed: true }).dblclick()

    const editor = page.getByRole('textbox', { name: 'Edit text' })
    await expect(editor).toBeVisible()
    await page.keyboard.press('Control+a')
    const unique = `Inline edit ${Date.now()}`
    await page.keyboard.type(unique)

    // Clicking away commits the edit back to the canvas.
    await page.getByRole('heading', { name: 'Builder' }).click()
    await expect(canvas.getByText(unique)).toBeVisible()
  })

  test('builds and saves a block using the keyboard only', async ({ page }) => {
    await page.goto('/builder')

    // Add a block without touching the mouse.
    const addText = page.getByRole('button', { name: 'Add Text block' })
    await addText.focus()
    await page.keyboard.press('Enter')

    // It lands on the canvas and becomes the selected, keyboard-focusable block.
    const canvas = page.getByRole('region', { name: 'Canvas' })
    await expect(
      canvas.getByRole('button', { name: 'Select text block', pressed: true })
    ).toBeVisible()

    // Edit its content and confirm the change is persisted (autosave).
    await page.getByLabel('Paragraph').fill('Hello from the keyboard')
    await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 15_000 })
  })

  test('undoes and redoes a canvas change with the keyboard', async ({ page }) => {
    await page.goto('/builder')

    const canvas = page.getByRole('region', { name: 'Canvas' })
    const textBlocks = canvas.getByRole('button', { name: 'Select text block' })
    const before = await textBlocks.count()

    await page.getByRole('button', { name: 'Add Text block' }).focus()
    await page.keyboard.press('Enter')
    await expect(textBlocks).toHaveCount(before + 1)

    // Undo returns the canvas to its previous state.
    await page.keyboard.press('Control+z')
    await expect(textBlocks).toHaveCount(before)

    // Redo re-applies the change.
    await page.keyboard.press('Control+Shift+z')
    await expect(textBlocks).toHaveCount(before + 1)
  })

  test('warns when the draft changed in another session', async ({ page, browser }) => {
    await signIn(page)

    // Make sure there is a site to edit, then take its builder URL.
    await page.goto('/dashboard')
    let editHref = await page.getByRole('link', { name: 'Edit' }).first().getAttribute('href')
    if (!editHref) {
      await page.goto('/builder')
      await page.getByRole('button', { name: 'Add Text block' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 15_000 })
      await page.goto('/dashboard')
      editHref = await page.getByRole('link', { name: 'Edit' }).first().getAttribute('href')
    }
    expect(editHref).toBeTruthy()

    // A second session opens the same draft before the first one changes anything.
    const other = await browser.newContext()
    const otherPage = await other.newPage()
    try {
      await signIn(otherPage)
      await otherPage.goto(editHref!)

      // Session A edits and autosaves, which moves the draft's `updatedAt` forward.
      await page.goto(editHref!)
      await page.getByRole('button', { name: 'Add Text block' }).focus()
      await page.keyboard.press('Enter')
      await expect(page.getByText('All changes saved')).toBeVisible({ timeout: 15_000 })

      // Session B is now stale: its save is rejected instead of clobbering A.
      await otherPage.getByRole('button', { name: 'Add Text block' }).focus()
      await otherPage.keyboard.press('Enter')
      const conflictBanner = otherPage
        .getByRole('alert')
        .filter({ hasText: 'This draft was changed' })
      await expect(conflictBanner).toContainText('another tab or session')
      await expect(otherPage.getByRole('button', { name: 'Keep my version' })).toBeVisible()
    } finally {
      await other.close()
    }
  })
})
