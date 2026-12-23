'use client';
import { kit } from '@/components/stage/tool/kit-classes';
import { ToolButton, ToolDialog } from '@/components/stage/tool/Tool';

import React, { useState, useMemo } from 'react';
import {
  Download,
  Copy,
  Check,
  FileCode,
  Image as ImageIcon,
  FileText,
  Eye,
  Loader2,
  ExternalLink,
  Layers,
} from 'lucide-react';
import { CanvasElement } from '@/features/thinklab/types';
import {
  exportToSvgString,
  downloadSvg,
  downloadPng,
  copyPngToClipboard,
  downloadPdf,
  openPdfPreview,
  getElementsBoundingBox,
} from '@/features/thinklab/lib/svg-exporter';

/* Controle segmentado no visual do kit (mesmo do <Segmented />). */
const segWrap = "inline-flex gap-0.5 rounded-md border border-base-300 bg-base-200/60 p-0.5";
const segItem = "inline-flex items-center justify-center gap-1 rounded-[5px] h-7 px-2.5 text-xs font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-primary [&_svg]:size-3.5";
const segOn = "bg-base-100 text-base-content shadow-sm";
const segOff = "text-base-content/60 hover:text-base-content";

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  elements: CanvasElement[];
  onNotify: (msg: string) => void;
  onOpenDatabaseJsonb?: () => void;
}

export function ExportModal({
  isOpen,
  onClose,
  elements,
  onNotify,
  onOpenDatabaseJsonb,
}: ExportModalProps) {
  // General options
  const [padding, setPadding] = useState<number>(40);
  const [transparentBg, setTransparentBg] = useState<boolean>(false);
  const [bgColor, setBgColor] = useState<string>('#ffffff');
  const [copied, setCopied] = useState<boolean>(false);
  const [copiedImage, setCopiedImage] = useState<boolean>(false);

  // PNG options
  const [pngScale, setPngScale] = useState<number>(2);
  const [isGeneratingPng, setIsGeneratingPng] = useState<boolean>(false);

  // PDF options
  const [pdfFormat, setPdfFormat] = useState<'a4' | 'a3' | 'letter'>('a4');
  const [pdfOrientation, setPdfOrientation] = useState<'auto' | 'portrait' | 'landscape'>('auto');
  const [pdfMargin, setPdfMargin] = useState<number>(36);
  const [pdfIncludeHeader, setPdfIncludeHeader] = useState<boolean>(true);
  const [pdfTitle, setPdfTitle] = useState<string>('Fluxograma ExcaliFlow');
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [isPreviewingPdf, setIsPreviewingPdf] = useState<boolean>(false);

  // Active view tab
  const [activeTab, setActiveTab] = useState<'preview' | 'code'>('preview');
  const [exportSection, setExportSection] = useState<'all' | 'png' | 'pdf' | 'svg' | 'json'>('all');

  const svgCode = useMemo(() => {
    if (!isOpen) return '';
    return exportToSvgString(elements, {
      padding,
      transparentBackground: transparentBg,
      backgroundColor: bgColor,
    });
  }, [isOpen, elements, padding, transparentBg, bgColor]);

  if (!isOpen) return null;

  const bounds = getElementsBoundingBox(elements, padding);
  const roundedWidth = Math.ceil(bounds.width);
  const roundedHeight = Math.ceil(bounds.height);

  // Copy SVG to clipboard
  const handleCopySvg = async () => {
    try {
      await navigator.clipboard.writeText(svgCode);
      setCopied(true);
      onNotify('Código SVG copiado para a área de transferência!');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onNotify('Não foi possível copiar automaticamente.');
    }
  };

  // Download SVG
  const handleDownloadSvg = () => {
    downloadSvg(svgCode, `diagrama-excaliflow-${Date.now()}.svg`);
    onNotify('Download do arquivo SVG iniciado!');
  };

  // Download PNG image
  const handleDownloadPng = async () => {
    try {
      setIsGeneratingPng(true);
      await downloadPng(
        svgCode,
        roundedWidth,
        roundedHeight,
        `diagrama-excaliflow-${Date.now()}.png`,
        pngScale
      );
      onNotify(`Download do arquivo PNG (${pngScale}x) concluído com sucesso!`);
    } catch {
      onNotify('Erro ao gerar imagem PNG no cliente.');
    } finally {
      setIsGeneratingPng(false);
    }
  };

  // Copy PNG image directly to clipboard
  const handleCopyPng = async () => {
    try {
      setCopiedImage(true);
      await copyPngToClipboard(
        svgCode,
        roundedWidth,
        roundedHeight,
        pngScale
      );
      onNotify('Imagem PNG copiada! Cole com Ctrl+V em chats ou editores.');
      setTimeout(() => setCopiedImage(false), 2500);
    } catch {
      onNotify('Área de transferência de imagem não suportada neste navegador.');
      setCopiedImage(false);
    }
  };

  // Download PDF Document
  const handleDownloadPdf = async () => {
    try {
      setIsGeneratingPdf(true);
      await downloadPdf(
        svgCode,
        roundedWidth,
        roundedHeight,
        `diagrama-excaliflow-${Date.now()}.pdf`,
        {
          format: pdfFormat,
          orientation: pdfOrientation,
          margin: pdfMargin,
          title: pdfTitle.trim() || 'Diagrama ExcaliFlow',
          includeHeader: pdfIncludeHeader,
        }
      );
      onNotify('Documento PDF gerado e baixado com sucesso!');
    } catch {
      onNotify('Erro ao gerar documento PDF.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Preview PDF Document in new browser tab
  const handlePreviewPdf = async () => {
    try {
      setIsPreviewingPdf(true);
      await openPdfPreview(
        svgCode,
        roundedWidth,
        roundedHeight,
        {
          format: pdfFormat,
          orientation: pdfOrientation,
          margin: pdfMargin,
          title: pdfTitle.trim() || 'Diagrama ExcaliFlow',
          includeHeader: pdfIncludeHeader,
        }
      );
      onNotify('Pré-visualização do PDF aberta em nova aba.');
    } catch {
      onNotify('Não foi possível abrir o leitor de PDF do navegador.');
    } finally {
      setIsPreviewingPdf(false);
    }
  };

  return (
    <ToolDialog
      open={isOpen}
      onClose={onClose}
      size="2xl"
      icon={<Download />}
      title="Central de exportação"
      description="PNG em alta resolução, PDF pronto para impressão ou vetor SVG."
      bodyClassName="flex max-h-[74vh] flex-col"
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <ToolButton variant="ghost" onClick={onClose}>
            Concluir / Fechar
          </ToolButton>
        </div>
      }
    >
      {/* Format Selector Navigation Pills */}
        <div className="flex items-center gap-1.5 py-3 border-b border-base-200/60 overflow-x-auto scrollbar-none shrink-0">
          <button
            onClick={() => setExportSection('all')}
            className={`${kit.btn} ${kit.xs} gap-1.5 ${
              exportSection === 'all' ? kit.soft : ''
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Todos os Formatos
          </button>
          <button
            onClick={() => setExportSection('png')}
            className={`${kit.btn} ${kit.xs} gap-1.5 ${
              exportSection === 'png' ? kit.soft : ''
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5 text-info" />
            Imagem PNG
          </button>
          <button
            onClick={() => setExportSection('pdf')}
            className={`${kit.btn} ${kit.xs} gap-1.5 ${
              exportSection === 'pdf' ? kit.soft : ''
            }`}
          >
            <FileText className="w-3.5 h-3.5 text-error" />
            Documento PDF
          </button>
          <button
            onClick={() => setExportSection('svg')}
            className={`${kit.btn} ${kit.xs} gap-1.5 ${
              exportSection === 'svg' ? kit.soft : ''
            }`}
          >
            <FileCode className="w-3.5 h-3.5 text-warning" />
            Vetor SVG
          </button>
        </div>

        {/* Body Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 my-3 flex-1 overflow-y-auto pr-1">
          {/* Options Column (5 cols) */}
          <div className="lg:col-span-5 space-y-4 text-xs">
            {/* General Canvas Options */}
            <div className="p-3 bg-base-200/50 rounded-xl border border-base-300 space-y-3">
              <div className="font-semibold text-xs text-base-content/90 flex items-center justify-between">
                <span>Configurações do Canvas</span>
                <span className="font-mono text-[10px] text-base-content/50">
                  {elements.length} {elements.length === 1 ? 'item' : 'itens'}
                </span>
              </div>

              {/* Background Color & Transparency */}
              <div>
                <label className="text-[11px] font-medium text-base-content/70 block mb-1">
                  Cor de Fundo
                </label>
                <div className="flex items-center gap-3">
                  <label className="cursor-pointer flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-primary checkbox-xs rounded"
                      checked={transparentBg}
                      onChange={(e) => setTransparentBg(e.target.checked)}
                    />
                    <span className="text-xs">Transparente</span>
                  </label>

                  {!transparentBg && (
                    <div className="flex items-center gap-1.5">
                      {['#ffffff', '#f8fafc', '#fefce8', '#f1f5f9', '#0f172a'].map((c) => (
                        <button
                          key={c}
                          onClick={() => setBgColor(c)}
                          className={`w-5 h-5 rounded-md border ${
                            bgColor === c ? 'ring-2 ring-primary ring-offset-1' : 'border-base-300'
                          }`}
                          style={{ backgroundColor: c }}
                          title={c}
                          aria-label={`Cor de fundo ${c}`}
                        />
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Margin / Padding */}
              <div>
                <label className="text-[11px] font-medium text-base-content/70 block mb-1">
                  Margem Externa (Padding)
                </label>
                <div className={`${segWrap} w-full`}>
                  {[20, 40, 80].map((p) => (
                    <button
                      key={p}
                      onClick={() => setPadding(p)}
                      className={`${segItem} flex-1 ${
                        padding === p ? segOn : segOff
                      }`}
                    >
                      {p}px
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* SECTION: PNG IMAGE EXPORT */}
            {(exportSection === 'all' || exportSection === 'png') && (
              <div className="p-3 bg-base-200/50 rounded-xl border border-info/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-xs flex items-center gap-1.5 text-info">
                    <ImageIcon className="w-4 h-4" />
                    <span>Exportar Imagem PNG</span>
                  </div>
                  <span className="text-[10px] bg-info/10 text-info font-mono px-1.5 py-0.5 rounded">
                    {Math.round(roundedWidth * pngScale)} × {Math.round(roundedHeight * pngScale)} px
                  </span>
                </div>

                <div>
                  <label className="text-[11px] text-base-content/70 block mb-1">
                    Escala de Resolução
                  </label>
                  <div className={`${segWrap} w-full`}>
                    {[
                      { scale: 1, label: '1x (Web)' },
                      { scale: 2, label: '2x (Retina HD)' },
                      { scale: 3, label: '3x (4K Ultra)' },
                    ].map((item) => (
                      <button
                        key={item.scale}
                        onClick={() => setPngScale(item.scale)}
                        className={`${segItem} flex-1 ${
                          pngScale === item.scale ? segOn : segOff
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    onClick={handleDownloadPng}
                    disabled={isGeneratingPng}
                    className={`${kit.btn} ${kit.sm} ${kit.primary} gap-1.5`}
                  >
                    {isGeneratingPng ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>Baixar PNG</span>
                  </button>

                  <button
                    onClick={handleCopyPng}
                    disabled={isGeneratingPng}
                    className={`${kit.btn} ${kit.sm} gap-1.5`}
                    title="Copiar imagem PNG para colar direto no chat ou documento"
                  >
                    {copiedImage ? (
                      <Check className="w-3.5 h-3.5 text-success" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copiedImage ? 'Copiado!' : 'Copiar Imagem'}</span>
                  </button>
                </div>
              </div>
            )}

            {/* SECTION: PDF DOCUMENT EXPORT */}
            {(exportSection === 'all' || exportSection === 'pdf') && (
              <div className="p-3 bg-base-200/50 rounded-xl border border-error/30 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-xs flex items-center gap-1.5 text-error">
                    <FileText className="w-4 h-4" />
                    <span>Exportar Documento PDF</span>
                  </div>
                  <span className="text-[10px] bg-error/10 text-error font-mono px-1.5 py-0.5 rounded">
                    jsPDF Vector
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-base-content/70 block mb-1">
                      Papel
                    </label>
                    <select aria-label="Papel"
                      value={pdfFormat}
                      onChange={(e) => setPdfFormat(e.target.value as 'a4' | 'a3' | 'letter')}
                      className={`${kit.field} w-full h-8`}
                    >
                      <option value="a4">A4 (Padrão)</option>
                      <option value="a3">A3 (Grande)</option>
                      <option value="letter">Carta (Letter)</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] text-base-content/70 block mb-1">
                      Orientação
                    </label>
                    <select aria-label="Orientação"
                      value={pdfOrientation}
                      onChange={(e) => setPdfOrientation(e.target.value as 'auto' | 'portrait' | 'landscape')}
                      className={`${kit.field} w-full h-8`}
                    >
                      <option value="auto">Automática ({roundedWidth >= roundedHeight ? 'Paisagem' : 'Retrato'})</option>
                      <option value="landscape">Paisagem (Horizontal)</option>
                      <option value="portrait">Retrato (Vertical)</option>
                    </select>
                  </div>
                </div>

                {/* PDF Header Checkbox & Title */}
                <div className="space-y-1.5">
                  <label className="cursor-pointer flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      className="checkbox checkbox-error checkbox-xs rounded"
                      checked={pdfIncludeHeader}
                      onChange={(e) => setPdfIncludeHeader(e.target.checked)}
                    />
                    <span className="text-xs">Incluir Cabeçalho & Data</span>
                  </label>

                  {pdfIncludeHeader && (
                    <input aria-label="Título do Diagrama no PDF"
                      type="text"
                      value={pdfTitle}
                      onChange={(e) => setPdfTitle(e.target.value)}
                      placeholder="Título do Diagrama no PDF"
                      className={`${kit.field} w-full text-xs h-8`}
                    />
                  )}
                </div>

                <div className="grid grid-cols-2 gap-1.5 pt-1">
                  <button
                    onClick={handleDownloadPdf}
                    disabled={isGeneratingPdf || isPreviewingPdf}
                    className={`${kit.btn} ${kit.sm} ${kit.primary} gap-1.5`}
                  >
                    {isGeneratingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>Baixar PDF</span>
                  </button>

                  <button
                    onClick={handlePreviewPdf}
                    disabled={isGeneratingPdf || isPreviewingPdf}
                    className={`${kit.btn} ${kit.sm} gap-1.5`}
                    title="Abrir o PDF em uma nova aba do navegador para visualização ou impressão direta"
                  >
                    {isPreviewingPdf ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <ExternalLink className="w-3.5 h-3.5" />
                    )}
                    <span>Ver no Navegador</span>
                  </button>
                </div>
              </div>
            )}

            {/* SECTION: SVG VETORIAL */}
            {(exportSection === 'all' || exportSection === 'svg') && (
              <div className="p-3 bg-base-200/50 rounded-xl border border-warning/30 space-y-2">
                <div className="font-semibold text-xs flex items-center gap-1.5 text-warning">
                  <FileCode className="w-4 h-4" />
                  <span>Vetor Puro SVG</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    onClick={handleDownloadSvg}
                    className={`${kit.btn} ${kit.sm} ${kit.primary} gap-1.5`}
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar SVG</span>
                  </button>

                  <button
                    onClick={handleCopySvg}
                    className={`${kit.btn} ${kit.sm} gap-1.5`}
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copiado!' : 'Copiar SVG'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Preview & Code Column (7 cols) */}
          <div className="lg:col-span-7 flex flex-col h-[460px]">
            {/* Tabs */}
            <div className="flex items-center justify-between border-b border-base-200 pb-2 mb-3 shrink-0">
              <div className={`${segWrap}`}>
                <button
                  onClick={() => setActiveTab('preview')}
                  className={`${segItem} ${
                    activeTab === 'preview' ? segOn : segOff
                  }`}
                >
                  <Eye className="w-3 h-3 mr-1" />
                  Visualização em Tempo Real
                </button>
                <button
                  onClick={() => setActiveTab('code')}
                  className={`${segItem} ${
                    activeTab === 'code' ? segOn : segOff
                  }`}
                >
                  <FileCode className="w-3 h-3 mr-1" />
                  Código SVG
                </button>
              </div>

              <div className="flex items-center gap-2 text-[11px] text-base-content/60 font-mono">
                <span>{roundedWidth} × {roundedHeight} px</span>
              </div>
            </div>

            {/* Preview Box */}
            {activeTab === 'preview' ? (
              <div
                className={`flex-1 rounded-2xl border border-base-300 p-4 flex items-center justify-center overflow-auto shadow-inner ${
                  transparentBg
                    ? 'bg-[radial-gradient(#cbd5e1_1px,transparent_1px)] [background-size:16px_16px]'
                    : ''
                }`}
                style={{
                  backgroundColor: transparentBg ? undefined : bgColor,
                }}
              >
                {elements.length === 0 ? (
                  <div className="text-center text-base-content/50 text-xs">
                    Nenhum elemento no canvas para pré-visualizar.
                  </div>
                ) : (
                  <div
                    className="max-w-full max-h-full flex items-center justify-center scale-95 transition-transform"
                    dangerouslySetInnerHTML={{ __html: svgCode }}
                  />
                )}
              </div>
            ) : (
              <div className="flex-1 rounded-2xl bg-neutral text-neutral-content p-4 font-mono text-[11px] overflow-auto shadow-inner">
                <pre className="whitespace-pre-wrap select-all">{svgCode}</pre>
              </div>
            )}
          </div>
        </div>
    </ToolDialog>
  );
}
