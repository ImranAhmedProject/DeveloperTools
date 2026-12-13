import {
  Accessibility, Activity, AlignLeft, ArrowDownUp, ArrowLeft, ArrowLeftRight, ArrowRight, ArrowUpRight, AtSign, Award, BadgeCheck, Baseline, Binary,
  Blend, Book, BookMarked, BookOpen, Bookmark, Boxes, Box, Braces, Brackets, Bug, Calendar, CaseSensitive, CaseLower, CaseUpper, Check, ChevronDown,
  ChevronLeft, ChevronRight, ChevronUp, CircleAlert, CircleCheck, CircleHelp, Clock, Cloud, Code, CodeXml, Columns2, Command, Compass, Component,
  Contrast, Container, Cookie, Copy, Cpu, Crop, Database, Dices, Diff, Download, Droplet, Eraser, ExternalLink, Eye, EyeOff, File, FileCode,
  FileJson, FileSearch, FileText, FileType, Filter, Fingerprint, Flag, FlaskConical, Folder, FolderTree, Frame, Gauge, GitBranch, GitCompare, GitMerge,
  Globe, GraduationCap, Grid3x3, Hammer, Hash, Heading, Heart, History, House, IdCard, Image, Inbox, Info, Italic, KeyRound, Keyboard,
  Languages, Laptop, Layers, LayoutGrid, LayoutTemplate, Library, Lightbulb, Link2, List, ListChecks, ListOrdered, ListTree, LoaderCircle, Lock, Mail, Map,
  Maximize2, Menu, Minus, Monitor, MonitorSmartphone, Moon, Move, Network, Newspaper, Package, PaintBucket, Paintbrush, Palette, PanelLeft, Percent,
  Pencil, Pilcrow, Pipette, Play, Plug, Plus, Printer, QrCode, Quote, Radical, Regex, RefreshCw, Replace, Rocket, RotateCcw, Route, Ruler, Scale,
  Scissors, ScrollText, Search, Send, Server, Settings, Shapes, Share2, Shield, ShieldCheck, Shuffle, Sigma, SlidersHorizontal, Smartphone, Sparkles,
  Spline, Split, Square, SquareDashed, Star, Sun, SwatchBook, Table, Table2, Tag, Terminal, TextCursor, TextSearch, Timer, Trash2, TriangleAlert,
  Type, Upload, WandSparkles, Webhook, Workflow, WrapText, Wrench, X, Zap, ClipboardList, Bold, Strikethrough
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

/**
 * Central icon registry. Data files refer to icons by these string names, so a typo is a compile error (IconName).
 * Add an icon by importing it above and adding one line here.
 */
const ICONS = {
  accessibility: Accessibility, activity: Activity, 'align-left': AlignLeft, 'arrow-down-up': ArrowDownUp, 'arrow-left': ArrowLeft, 'arrow-left-right': ArrowLeftRight,
  'arrow-right': ArrowRight, 'arrow-up-right': ArrowUpRight, 'at-sign': AtSign, award: Award, 'badge-check': BadgeCheck, baseline: Baseline, binary: Binary,
  blend: Blend, bold: Bold, strikethrough: Strikethrough, book: Book, 'book-marked': BookMarked, 'book-open': BookOpen, bookmark: Bookmark, boxes: Boxes, box: Box, braces: Braces, brackets: Brackets, bug: Bug,
  calendar: Calendar, 'case-sensitive': CaseSensitive, 'case-lower': CaseLower, 'case-upper': CaseUpper, check: Check, 'chevron-down': ChevronDown,
  'chevron-left': ChevronLeft, 'chevron-right': ChevronRight, 'chevron-up': ChevronUp, 'circle-alert': CircleAlert, 'circle-check': CircleCheck, 'circle-help': CircleHelp,
  clipboard: ClipboardList, clock: Clock, cloud: Cloud, code: Code, 'code-xml': CodeXml, columns: Columns2, command: Command, compass: Compass, component: Component,
  contrast: Contrast, container: Container, cookie: Cookie, copy: Copy, cpu: Cpu, crop: Crop, database: Database, dices: Dices, diff: Diff, download: Download,
  droplet: Droplet, eraser: Eraser, external: ExternalLink, eye: Eye, 'eye-off': EyeOff, file: File, 'file-code': FileCode, 'file-json': FileJson, 'file-search': FileSearch,
  'file-text': FileText, 'file-type': FileType, filter: Filter, fingerprint: Fingerprint, flag: Flag, flask: FlaskConical, folder: Folder, 'folder-tree': FolderTree, frame: Frame,
  gauge: Gauge, 'git-branch': GitBranch, 'git-compare': GitCompare, 'git-merge': GitMerge, globe: Globe, 'graduation-cap': GraduationCap, grid: Grid3x3, hammer: Hammer,
  hash: Hash, heading: Heading, heart: Heart, history: History, home: House, 'id-card': IdCard, image: Image, inbox: Inbox, info: Info, italic: Italic, key: KeyRound,
  keyboard: Keyboard, languages: Languages, laptop: Laptop, layers: Layers, 'layout-grid': LayoutGrid, 'layout-template': LayoutTemplate, library: Library, lightbulb: Lightbulb,
  link: Link2, list: List, 'list-checks': ListChecks, 'list-ordered': ListOrdered, 'list-tree': ListTree, loader: LoaderCircle, lock: Lock, mail: Mail, map: Map,
  maximize: Maximize2, menu: Menu, minus: Minus, monitor: Monitor, 'monitor-smartphone': MonitorSmartphone, moon: Moon, move: Move, network: Network, newspaper: Newspaper,
  package: Package, 'paint-bucket': PaintBucket, paintbrush: Paintbrush, palette: Palette, 'panel-left': PanelLeft, percent: Percent, pencil: Pencil, pilcrow: Pilcrow,
  pipette: Pipette, play: Play, plug: Plug, plus: Plus, printer: Printer, 'qr-code': QrCode, quote: Quote, radical: Radical, regex: Regex, refresh: RefreshCw, replace: Replace,
  rocket: Rocket, undo: RotateCcw, route: Route, ruler: Ruler, scale: Scale, scissors: Scissors, scroll: ScrollText, search: Search, send: Send, server: Server,
  settings: Settings, shapes: Shapes, share: Share2, shield: Shield, 'shield-check': ShieldCheck, shuffle: Shuffle, sigma: Sigma, sliders: SlidersHorizontal,
  smartphone: Smartphone, sparkles: Sparkles, spline: Spline, split: Split, square: Square, 'square-dashed': SquareDashed, star: Star, sun: Sun, swatches: SwatchBook,
  table: Table, 'table-2': Table2, tag: Tag, terminal: Terminal, 'text-cursor': TextCursor, 'text-search': TextSearch, timer: Timer, trash: Trash2, 'triangle-alert': TriangleAlert,
  type: Type, upload: Upload, wand: WandSparkles, webhook: Webhook, workflow: Workflow, 'wrap-text': WrapText, wrench: Wrench, close: X, zap: Zap
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];
export const isIconName = (v: string): v is IconName => v in ICONS;

interface IconProps {
  name: IconName;
  size?: number | string;
  className?: string;
  /** Fill the shape (used for the "favorite" star). */
  filled?: boolean;
}

/** Decorative icon (aria-hidden). Give the surrounding control an accessible name instead. */
export function Icon({ name, size = '1.1em', className, filled }: IconProps) {
  const Cmp = ICONS[name];
  return <Cmp width={size} height={size} strokeWidth={1.75} aria-hidden="true" focusable="false" className={className} fill={filled ? 'currentColor' : 'none'} />;
}
