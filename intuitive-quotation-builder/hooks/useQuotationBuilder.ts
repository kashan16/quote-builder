'use client'

import { ColumnMapping, LineItem, QuoteInfo } from '@/types'
import { useCallback, useState } from 'react'

/**/
const API_BASE = process.env.NEXT_PUBLIC_QUOTE_API_URL ?? 'http://localhost:8000'

export interface ParsedFile {
    fileName:   string
    sheetName:  string
    headers:    string[]
    dataRows:   (string | number | boolean | null)[][]
    mapping:    ColumnMapping
    lineItems:  LineItem[]
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

export const today      = new Date().toISOString().split('T')[0]
export const thirtyDays = new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0]

export const defaultQuoteInfo: QuoteInfo = {
    quoteNumber:             `QT-${Date.now().toString().slice(-6)}`,
    validUntil:              thirtyDays,
    paymentTerm:             'Due on Shipment/Delivery',
    resellerPartnerName:     'Intuitive Technology Partners',
    resellerPartnerAddress:  '33 Wood Ave South, Suite 600, Iselin, NJ 08830 USA',
    customerLegalName:       '',
    customerContactName:     '',
    billToAddress:           '',
    shipToAddress:           '',
    projectName:             '',
    currency:                'USD',
    overallMargin:           0,
    taxRate:                 0,
    shipping:                0,
    notes:                   'All prices are exclusive of applicable taxes. This quotation is valid for 30 days from the date of issue.',
}

const EMPTY_ITEM: LineItem = {
    mfrPart: '', sku: '', description: '', qty: '', unit: '',
    unitPrice: '', margin: '', total: '', serviceMonths: '', _source: 'manual',
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

/** Compute the effective line total honouring per-item margin. */
function computeLineTotal(item: LineItem): string {
    const qty        = Number(item.qty)       || 0
    const unitPrice  = Number(item.unitPrice) || 0
    const margin     = Number(item.margin)    || 0
    if (qty <= 0 || unitPrice <= 0) return ''
    return (unitPrice * (1 + margin / 100) * qty).toFixed(2)
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useQuotationBuilder() {
    const [step,         setStep]         = useState(1)
    const [files,        setFiles]        = useState<(File | null)[]>([null, null, null])
    const [parsed,       setParsed]       = useState<(ParsedFile | null)[]>([null, null, null])
    const [mappings,     setMappings]     = useState<(ColumnMapping | null)[]>([null, null, null])
    const [lineItems,    setLineItems]    = useState<LineItem[]>([])
    const [quoteInfo,    setQuoteInfo]    = useState<QuoteInfo>(defaultQuoteInfo)
    const [isGenerating, setIsGenerating] = useState(false)
    const [isParsing,    setIsParsing]    = useState(false)
    const [error,        setError]        = useState('')

    const activeFiles = files.filter(Boolean)

    const mapLineItem = (i: Record<string, unknown>, fallbackSource: string): LineItem => ({
        mfrPart:       String(i.mfr_part      ?? ''),
        sku:           String(i.sku           ?? ''),
        description:   String(i.description   ?? ''),
        qty:           i.qty                  ?? '',
        unit:          String(i.unit          ?? ''),
        unitPrice:     i.unit_price           ?? '',
        margin:        '',
        total:         i.total                ?? '',
        serviceMonths: i.service_months != null ? String(i.service_months) : '',
        _source:       String(i.source        ?? fallbackSource),
    })

    const handleFile = useCallback(async (index: number, file: File | null) => {
        if (!file) return
        setFiles(prev => { const n = [...prev]; n[index] = file; return n })
        setIsParsing(true)
        setError('')
        try {
            const form = new FormData()
            form.append('file', file)
            const res = await fetch(`${API_BASE}/parse`, { method: 'POST', body: form })
            if (!res.ok) {
                const body = await res.json().catch(() => null)
                throw new Error(body?.detail?.message ?? body?.detail ?? `HTTP ${res.status}`)
            }
            const data = await res.json()
            const parsedFile: ParsedFile = {
                fileName:  file.name,
                sheetName: data.sheet_name,
                headers:   data.headers,
                dataRows:  data.data_rows,
                mapping: {
                    description:   data.mapping.description,
                    qty:           data.mapping.qty,
                    unit:          data.mapping.unit,
                    unitPrice:     data.mapping.unit_price,
                    total:         data.mapping.total,
                    mfrPart:       data.mapping.mfr_part       ?? -1,
                    sku:           data.mapping.sku            ?? -1,
                    serviceMonths: data.mapping.service_months ?? -1,
                },
                lineItems: data.line_items.map((i: Record<string, unknown>) =>
                    mapLineItem(i, file.name)
                ),
            }
            setParsed(prev =>   { const n = [...prev]; n[index] = parsedFile;         return n })
            setMappings(prev => { const n = [...prev]; n[index] = parsedFile.mapping; return n })
        } catch (err) {
            setError(`Failed to parse ${file.name}: ${err instanceof Error ? err.message : String(err)}`)
            setFiles(prev => { const n = [...prev]; n[index] = null; return n })
        } finally {
            setIsParsing(false)
        }
    }, [])

    const handleRemove = useCallback((index: number) => {
        setFiles(prev =>    { const n = [...prev]; n[index] = null; return n })
        setParsed(prev =>   { const n = [...prev]; n[index] = null; return n })
        setMappings(prev => { const n = [...prev]; n[index] = null; return n })
    }, [])

    const handleMappingChange = (
        fileIndex: number,
        field: keyof ColumnMapping,
        colIndex: number,
    ) => {
        setMappings(prev => {
            const n = [...prev]
            if (!n[fileIndex]) return prev
            n[fileIndex] = { ...n[fileIndex]!, [field]: colIndex }
            return n
        })
    }

    const handleBuildItems = async () => {
        const activeSlots = files
            .map((f, i) => ({ file: f, idx: i }))
            .filter(({ file }) => file !== null)

        if (activeSlots.length === 0) {
            setLineItems([{ ...EMPTY_ITEM }])
            setStep(3)
            return
        }

        setIsParsing(true)
        setError('')
        try {
            const form = new FormData()
            activeSlots.forEach(({ file }) => form.append('files', file!))
            form.append('dedup', 'false')
            const res = await fetch(`${API_BASE}/parse/multi`, { method: 'POST', body: form })
            if (!res.ok) {
                const body = await res.json().catch(() => null)
                throw new Error(body?.detail ?? `HTTP ${res.status}`)
            }
            const data: Record<string, unknown>[] = await res.json()
            const merged: LineItem[] = data.map(i => mapLineItem(i, ''))
            setLineItems(merged.length ? merged : [{ ...EMPTY_ITEM }])
        } catch (err) {
            setError(`Failed to merge files: ${err instanceof Error ? err.message : String(err)}`)
            setLineItems([{ ...EMPTY_ITEM }])
        } finally {
            setIsParsing(false)
            setStep(3)
        }
    }

    const handleItemChange = (index: number, field: keyof LineItem, value: string) => {
        setLineItems(prev => {
            const next = [...prev]
            next[index] = { ...next[index], [field]: value }
            if (field === 'qty' || field === 'unitPrice' || field === 'margin') {
                const computed = computeLineTotal(next[index])
                if (computed !== '') next[index].total = computed
            }
            return next
        })
    }

    const handleItemDelete = (index: number) =>
        setLineItems(prev => prev.filter((_, i) => i !== index))

    const handleItemAdd = () =>
        setLineItems(prev => [...prev, { ...EMPTY_ITEM }])

    const handleGenerate = async () => {
        setIsGenerating(true)
        setError('')
        try {
            const overallMarginPct = Number(quoteInfo.overallMargin) || 0

            // Format date MM-DD-YYYY for backend
            const fmtDate = (d: string) => {
                if (!d) return ''
                const m = d.match(/^(\d{4})-(\d{2})-(\d{2})$/)
                return m ? `${m[2]}-${m[3]}-${m[1]}` : d
            }

            const payload = {
                quote_info: {
                    quote_number:             quoteInfo.quoteNumber,
                    valid_until:              fmtDate(quoteInfo.validUntil ?? ''),
                    payment_term:             quoteInfo.paymentTerm     ?? '',
                    reseller_partner_name:    quoteInfo.resellerPartnerName    ?? '',
                    reseller_partner_address: quoteInfo.resellerPartnerAddress ?? '',
                    customer_legal_name:      quoteInfo.customerLegalName   ?? '',
                    customer_contact_name:    quoteInfo.customerContactName ?? '',
                    bill_to_address:          quoteInfo.billToAddress       ?? '',
                    ship_to_address:          quoteInfo.shipToAddress       ?? '',
                    project_name:             quoteInfo.projectName         ?? '',
                    currency:                 quoteInfo.currency ?? 'USD',
                    tax_rate:                 quoteInfo.taxRate  ?? 0,
                    shipping:                 quoteInfo.shipping ?? 0,
                    notes:                    quoteInfo.notes ?? '',
                },
                line_items: lineItems.map(i => {
                    const qty            = Number(i.qty)       || 0
                    const unitPrice      = Number(i.unitPrice) || 0
                    const itemMarginPct  = Number(i.margin)    || 0
                    // Effective unit price = base × (1 + itemMargin%) × (1 + overallMargin%)
                    const effectiveUnitPrice = unitPrice
                        * (1 + itemMarginPct  / 100)
                        * (1 + overallMarginPct / 100)
                    const lineTotal = effectiveUnitPrice * qty

                    return {
                        mfr_part:       i.mfrPart       ?? '',
                        sku:            i.sku           ?? '',
                        description:    i.description   ?? '',
                        qty:            qty,
                        unit:           i.unit          ?? '',
                        unit_price:     effectiveUnitPrice > 0
                            ? parseFloat(effectiveUnitPrice.toFixed(2))
                            : (unitPrice || ''),
                        total:          lineTotal > 0
                            ? parseFloat(lineTotal.toFixed(2))
                            : '',
                        service_months: i.serviceMonths ?? '',
                        source:         i._source       ?? '',
                    }
                }),
            }

            const res = await fetch(`${API_BASE}/generate-quote`, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify(payload),
            })
            if (!res.ok) {
                const body = await res.json().catch(() => null)
                throw new Error(body?.detail ?? `Server error: ${res.status}`)
            }

            const slugify = (s: string) =>
                s.trim().toLowerCase().replace(/[^\w\s-]/g, '').replace(/[\s_]+/g, '-') || 'unknown'

            const customerSlug = slugify(quoteInfo.customerLegalName ?? '')
            const projectSlug  = slugify(quoteInfo.projectName       ?? '')
            const quoteSlug    = slugify(quoteInfo.quoteNumber)
            const filename     = `Intuitive-${customerSlug}-${projectSlug}-quote-${quoteSlug}.xlsx`

            const blob = await res.blob()
            const url  = URL.createObjectURL(blob)
            const a    = document.createElement('a')
            a.href     = url
            a.download = filename
            a.click()
            URL.revokeObjectURL(url)
            setStep(4)
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Unknown error')
        } finally {
            setIsGenerating(false)
        }
    }

    return {
        step, setStep,
        files, parsed, mappings,
        lineItems, setLineItems,
        quoteInfo, setQuoteInfo,
        isParsing, isGenerating,
        error, setError,
        activeFiles,
        handleFile, handleRemove,
        handleMappingChange,
        handleBuildItems,
        handleItemChange, handleItemDelete, handleItemAdd,
        handleGenerate,
    }
}
