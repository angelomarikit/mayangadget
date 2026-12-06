import { useState } from 'react'
import { Button, Field, FileUploadButton, PageHeader, controlClass } from '../../components/admin/ui'
import type { PromotionCard, SectionBlock } from '../../domain/types'
import { useDemo } from '../../demo/DemoProvider'
import { StorefrontPreview } from '../storefront/Storefront'

function readPoster(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read that poster.'))
    reader.onload = () => {
      const image = new Image()
      image.onload = () => {
        const longest = Math.max(image.width, image.height)
        const scale = longest > 1200 ? 1200 / longest : 1
        const canvas = document.createElement('canvas')
        canvas.width = Math.round(image.width * scale)
        canvas.height = Math.round(image.height * scale)
        const context = canvas.getContext('2d')
        if (!context) {
          reject(new Error('Could not prepare that poster.'))
          return
        }
        context.drawImage(image, 0, 0, canvas.width, canvas.height)
        resolve(canvas.toDataURL('image/jpeg', 0.82))
      }
      image.onerror = () => reject(new Error('Could not open that poster.'))
      image.src = String(reader.result)
    }
    reader.readAsDataURL(file)
  })
}

const labels: Record<SectionBlock['key'], string> = {
  announcement: 'Announcement bar',
  header: 'Header',
  hero: 'Hero slideshow',
  categories: 'Category shortcuts',
  salePromotions: 'Sale promotions',
  featuredCollections: 'Featured collections',
  featuredProducts: 'Featured products',
  promo: 'Promotional banner',
  latestArrivals: 'Latest arrivals',
  feedback: 'Customer feedback',
  blog: 'Blog articles',
  footer: 'Footer',
}

export function ContentEditorPage() {
  const { state, api } = useDemo()
  const [selected, setSelected] = useState(state.sectionDraft[0]?.id ?? '')
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop')
  const [pane, setPane] = useState<'sections' | 'preview' | 'settings'>('preview')
  const section = state.sectionDraft.find((item) => item.id === selected) ?? state.sectionDraft[0]
  const dirty = JSON.stringify(state.sectionDraft) !== JSON.stringify(state.sectionPublished)

  const update = (patch: Partial<SectionBlock>) => {
    if (!section) return
    api.setSections(state.sectionDraft.map((item) => (item.id === section.id ? { ...item, ...patch } : item)))
  }
  const movePromo = (index: number, direction: -1 | 1) => {
    if (!section?.promotions) return
    const target = index + direction
    if (target < 0 || target >= section.promotions.length) return
    const next = [...section.promotions]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    update({ promotions: next })
  }
  const movePhoto = (index: number, direction: -1 | 1) => {
    const list = section?.photos ?? []
    const target = index + direction
    if (target < 0 || target >= list.length) return
    const next = [...list]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    update({ photos: next })
  }
  const move = (direction: -1 | 1) => {
    const index = state.sectionDraft.findIndex((item) => item.id === section?.id)
    const target = index + direction
    if (index < 0 || target < 0 || target >= state.sectionDraft.length) return
    const next = [...state.sectionDraft]
    const [item] = next.splice(index, 1)
    next.splice(target, 0, item)
    api.setSections(next)
  }

  return (
    <div className="flex h-[calc(100vh-8.5rem)] min-h-[32rem] flex-col">
      <PageHeader
        title="Homepage editor"
        description="Edit the fixed section registry. The preview does not run custom HTML or JavaScript."
        actions={
          <>
            <Button onClick={() => setDevice((value) => (value === 'desktop' ? 'mobile' : 'desktop'))}>{device === 'desktop' ? 'Mobile preview' : 'Desktop preview'}</Button>
            <Button onClick={() => api.discardSections()} disabled={!dirty}>Discard draft</Button>
            <Button onClick={() => api.notify('Your draft is saved.')}>Save draft</Button>
            <Button variant="primary" onClick={() => api.publishSections()}>Publish</Button>
          </>
        }
      />
      <p className="mb-2 text-xs text-muted">{dirty ? 'Unpublished draft changes.' : 'Draft matches the published preview.'} Website content and the online store editor share this document.</p>
      <div className="mb-2 flex gap-2 lg:hidden">
        {(['sections', 'preview', 'settings'] as const).map((id) => (
          <button key={id} type="button" className={`rounded-md border px-2 py-1 text-xs ${pane === id ? 'border-brand bg-brand-soft' : 'border-line bg-white'}`} onClick={() => setPane(id)}>{id}</button>
        ))}
      </div>
      <div className="grid min-h-0 flex-1 gap-3 lg:grid-cols-[16rem_minmax(0,1fr)_18rem]">
        <aside className={`overflow-auto rounded-lg border border-line bg-white p-2 ${pane === 'sections' ? 'block' : 'hidden lg:block'}`}>
          {state.sectionDraft.map((item) => (
            <button key={item.id} type="button" onClick={() => { setSelected(item.id); setPane('settings') }} className={`mb-1 flex w-full items-center justify-between rounded-md px-2 py-2 text-left text-sm ${item.id === section?.id ? 'bg-brand-soft' : 'hover:bg-canvas'}`}>
              <span>{labels[item.key]}</span>
              <span className="text-[10px] uppercase text-muted">{item.visible ? 'Shown' : 'Hidden'}</span>
            </button>
          ))}
        </aside>
        <div className={`min-h-0 overflow-auto rounded-lg border border-line bg-slate-200 ${pane === 'preview' ? 'block' : 'hidden lg:block'}`}>
          <div className={device === 'mobile' ? 'mx-auto my-4 h-[740px] w-[390px] overflow-auto border border-line bg-white shadow' : 'min-h-full bg-white'}>
            <StorefrontPreview sections={state.sectionDraft} selectedId={section?.id} onSelect={setSelected} />
          </div>
        </div>
        <aside className={`overflow-auto rounded-lg border border-line bg-white p-3 ${pane === 'settings' ? 'block' : 'hidden lg:block'}`}>
          {section ? (
            <div className="grid gap-3">
              <h2 className="text-sm font-semibold">{labels[section.key]}</h2>
              <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={section.visible} onChange={(event) => update({ visible: event.target.checked })} /> Show section</label>
              <div className="flex gap-2">
                <Button size="sm" type="button" onClick={() => move(-1)}>Move up</Button>
                <Button size="sm" type="button" onClick={() => move(1)}>Move down</Button>
              </div>
              {section.key === 'hero' ? (
                <div className="grid gap-2">
                  {section.slides.map((slide, index) => {
                    const patch = (field: Partial<SectionBlock['slides'][number]>) => update({ slides: section.slides.map((item, itemIndex) => itemIndex === index ? { ...item, ...field } : item) })
                    return (
                      <div key={`${section.id}-slide-${index}`} className="grid gap-2 rounded-md border border-line p-2">
                        <p className="text-sm font-semibold">Slide {index + 1}</p>
                        <Field label="Background image" hint="Path or address of the banner photo. Text stays on top of the image."><input className={controlClass()} value={slide.image} onChange={(event) => patch({ image: event.target.value })} /></Field>
                        <Field label="Eyebrow"><input className={controlClass()} value={slide.eyebrow} onChange={(event) => patch({ eyebrow: event.target.value })} /></Field>
                        <Field label="Headline"><input className={controlClass()} value={slide.title} onChange={(event) => patch({ title: event.target.value })} /></Field>
                        <Field label="Description"><textarea className="mt-2 min-h-16 w-full rounded-md border border-line px-2 py-2 text-sm" value={slide.subtitle} onChange={(event) => patch({ subtitle: event.target.value })} /></Field>
                        <Field label="Button label"><input className={controlClass()} value={slide.buttonLabel} onChange={(event) => patch({ buttonLabel: event.target.value })} /></Field>
                        <Field label="Button destination" hint="Use a path like /collections or a #anchor on the preview."><input className={controlClass()} value={slide.buttonHref} onChange={(event) => patch({ buttonHref: event.target.value })} /></Field>
                      </div>
                    )
                  })}
                </div>
              ) : (
                <>
                  <Field label="Title"><input className={controlClass()} value={section.title} onChange={(event) => update({ title: event.target.value })} /></Field>
                  <Field label="Description"><textarea className="min-h-20 w-full rounded-md border border-line px-2 py-2 text-sm" value={section.subtitle} onChange={(event) => update({ subtitle: event.target.value })} /></Field>
                  <Field label="Button label"><input className={controlClass()} value={section.buttonLabel} onChange={(event) => update({ buttonLabel: event.target.value })} /></Field>
                  <Field label="Button link" hint="Use a #anchor on the preview, such as #featured-products."><input className={controlClass()} value={section.buttonHref} onChange={(event) => update({ buttonHref: event.target.value })} /></Field>
                </>
              )}
              {section.key === 'salePromotions' ? (
                <div className="grid gap-2">
                  <p className="text-sm text-muted">Each card is one promotion poster. Add, replace, or hide posters here. The row keeps moving on the storefront.</p>
                  {(section.promotions ?? []).map((promo, index) => {
                    const patch = (field: Partial<PromotionCard>) => update({ promotions: (section.promotions ?? []).map((item, itemIndex) => itemIndex === index ? { ...item, ...field } : item) })
                    return (
                      <div key={promo.id} className="grid gap-2 rounded-md border border-line p-2">
                        <p className="text-sm font-semibold">Poster {index + 1}</p>
                        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={promo.visible} onChange={(event) => patch({ visible: event.target.checked })} /> Show this poster</label>
                        <Field label="Title"><input className={controlClass()} value={promo.title} onChange={(event) => patch({ title: event.target.value })} /></Field>
                        <Field label="Image" hint="Paste a site path or use the button below to pick a new poster.">
                          <input className={controlClass()} value={promo.image.startsWith('data:') ? '' : promo.image} onChange={(event) => patch({ image: event.target.value })} />
                          {promo.image.startsWith('data:') ? <img src={promo.image} alt="" className="mt-2 max-h-32 rounded-md border border-line object-contain" /> : null}
                          <div className="mt-2">
                            <FileUploadButton
                              onFiles={(files) => {
                                const file = files[0]
                                if (file) void readPoster(file).then((image) => patch({ image }))
                              }}
                            >
                              Choose poster image
                            </FileUploadButton>
                          </div>
                        </Field>
                        <Field label="Link" hint="Optional. Leave blank to show the poster without a destination."><input className={controlClass()} value={promo.href} onChange={(event) => patch({ href: event.target.value })} /></Field>
                        <div className="flex gap-2">
                          <Button size="sm" type="button" onClick={() => movePromo(index, -1)}>Move up</Button>
                          <Button size="sm" type="button" onClick={() => movePromo(index, 1)}>Move down</Button>
                          <Button size="sm" type="button" onClick={() => update({ promotions: (section.promotions ?? []).filter((item) => item.id !== promo.id) })}>Remove</Button>
                        </div>
                      </div>
                    )
                  })}
                  <Button size="sm" type="button" onClick={() => update({ promotions: [...(section.promotions ?? []), { id: crypto.randomUUID(), title: 'New promotion', image: '', href: '', visible: true }] })}>Add poster</Button>
                </div>
              ) : null}
              {section.key === 'feedback' ? (
                <div className="grid gap-2">
                  <p className="text-sm text-muted">Photos in the happy customers carousel. The first photos appear in the preview.</p>
                  {(section.photos ?? []).map((src, index) => {
                    const patch = (image: string) => update({ photos: (section.photos ?? []).map((item, itemIndex) => (itemIndex === index ? image : item)) })
                    return (
                      <div key={`feedback-photo-${index}`} className="grid gap-2 rounded-md border border-line p-2">
                        <p className="text-sm font-semibold">Photo {index + 1}</p>
                        {src && !src.startsWith('data:') ? (
                          <Field label="Image path" hint="Site path such as /images/customers/photo.webp"><input className={controlClass()} value={src} onChange={(event) => patch(event.target.value)} /></Field>
                        ) : null}
                        {src ? <img src={src} alt="" className="aspect-[3/4] w-full max-w-[120px] rounded-lg border border-line object-cover" /> : null}
                        <Field label="Replace or add image">
                          <FileUploadButton
                            onFiles={(files) => {
                              const file = files[0]
                              if (file) {
                                void readPoster(file).then((image) => patch(image)).catch(() => api.notify('Could not add that photo. Try another image.', 'error'))
                              }
                            }}
                          >
                            Choose photo
                          </FileUploadButton>
                        </Field>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" type="button" onClick={() => movePhoto(index, -1)}>Move up</Button>
                          <Button size="sm" type="button" onClick={() => movePhoto(index, 1)}>Move down</Button>
                          <Button size="sm" type="button" onClick={() => update({ photos: (section.photos ?? []).filter((_, itemIndex) => itemIndex !== index) })}>Remove</Button>
                        </div>
                      </div>
                    )
                  })}
                  <Button
                    size="sm"
                    type="button"
                    onClick={() => update({ photos: [...(section.photos ?? []), ''] })}
                  >
                    Add photo slot
                  </Button>
                  <Field label="Add several photos at once">
                    <FileUploadButton
                      multiple
                      onFiles={(files) => {
                        void Promise.all(Array.from(files).map((file) => readPoster(file)))
                          .then((images) => update({ photos: [...(section.photos ?? []).filter(Boolean), ...images] }))
                          .catch(() => api.notify('Some photos could not be added. Try again with JPG or PNG files.', 'error'))
                      }}
                    >
                      Choose photos
                    </FileUploadButton>
                  </Field>
                </div>
              ) : null}
              {section.productIds.length > 0 ? (
                <fieldset>
                  <legend className="mb-1 text-sm font-medium">Products in this section</legend>
                  {state.products.filter((product) => product.status === 'active').map((product) => (
                    <label key={product.id} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={section.productIds.includes(product.id)} onChange={(event) => update({ productIds: event.target.checked ? [...section.productIds, product.id] : section.productIds.filter((id) => id !== product.id) })} />
                      {product.title}
                    </label>
                  ))}
                </fieldset>
              ) : null}
            </div>
          ) : null}
        </aside>
      </div>
    </div>
  )
}
