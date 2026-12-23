import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from '@/lib/api'
import { createCategory, updateCategory } from './categories.service'

vi.mock('@/lib/api', () => ({
  api: { post: vi.fn(), patch: vi.fn() },
}))

afterEach(() => {
  vi.resetAllMocks()
  vi.restoreAllMocks()
})

describe('category requests', () => {
  it.each([undefined, '', '   '])('assigns a hex color when the color is %j', async (color) => {
    vi.mocked(api.post).mockResolvedValue({ data: {} })

    await createCategory({ name: 'Viagem', color })

    expect(api.post).toHaveBeenCalledWith('/categories', {
      name: 'Viagem',
      color: expect.stringMatching(/^#[0-9A-F]{6}$/i),
    })
  })

  it('uses different palette entries for different random draws', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {} })
    vi.spyOn(Math, 'random').mockReturnValueOnce(0).mockReturnValueOnce(0.99)

    await createCategory({ name: 'Viagem' })
    await createCategory({ name: 'Cinema' })

    const [[, first], [, second]] = vi.mocked(api.post).mock.calls
    expect.assert(typeof first === 'object' && first !== null && 'color' in first)
    expect.assert(typeof second === 'object' && second !== null && 'color' in second)
    expect(first.color).not.toBe(second.color)
  })

  it('preserves an explicit color', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: {} })

    await createCategory({ name: 'Viagem', color: '#127362' })

    expect(api.post).toHaveBeenCalledWith('/categories', {
      name: 'Viagem',
      color: '#127362',
    })
  })

  it('sends an explicit null when removing an icon and leaves an omitted color alone', async () => {
    vi.mocked(api.patch).mockResolvedValue({ data: {} })

    await updateCategory('category-1', { name: 'Viagem', icon: null })

    expect(api.patch).toHaveBeenCalledWith('/categories/category-1', {
      name: 'Viagem',
      icon: null,
    })
  })
})
