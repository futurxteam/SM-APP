import React, { useEffect, useState, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Capacitor, registerPlugin } from '@capacitor/core';
import api from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';
import Card from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import LoadingSpinner from '../../components/ui/LoadingSpinner';
import {
  Building2, Calendar, IndianRupee, Users, User, ShoppingBag,
  Wallet, Layers, CheckSquare, Flag, ArrowLeft, Download,
  Plus, AlertCircle, CheckCircle, Clock, Upload, Trash2, Edit3, MapPin,
  Search, Check, Filter, X, CheckCircle2, PlayCircle, PauseCircle, AlertTriangle, FileText, ExternalLink, Image,
  ShieldCheck, ShieldAlert, Crosshair, RefreshCw, Navigation, FileSpreadsheet, Settings
} from 'lucide-react';
import dayjs from 'dayjs';
import LocationTrackingTab from '../../components/location/LocationTrackingTab';
import ProjectLocationSection from '../../components/location/ProjectLocationSection';
import ScheduleTab from '../../components/projects/ScheduleTab';
import InteractiveLocationPicker from '../../components/location/InteractiveLocationPicker';
import ExportReportModal from '../../components/common/ExportReportModal';
import SeedDataModal from '../../components/projects/SeedDataModal';
import GeoAttendanceSettingsModal from '../../components/projects/GeoAttendanceSettingsModal';
import EditAccessBanner from '../../components/projects/EditAccessBanner';
import EditExpenseModal from '../../components/projects/EditExpenseModal';

const MATERIAL_SUBDIVISIONS = [
  'Civil',
  'Electrical',
  'Plumbing',
  'Carpentry',
  'Painting',
  'Welding',
  'Tiles',
  'Partition',
  'Glazing',
  'Gypsum',
  'General',
];

const LABOUR_SUBDIVISIONS = [
  'Civil',
  'Electrical',
  'Plumbing',
  'Carpentry',
  'Painting',
  'Welding',
  'Tiles',
  'Partition',
  'Glazing',
  'Gypsum',
  'Unloading',
  'Cleaning',
  'General',
];

const UNIFIED_EXPENSE_CATEGORIES = [
  { value: 'material', label: 'Material charges' },
  { value: 'tools_rental', label: 'Rental (Tools / Equipment / Material Rental)' },
  { value: 'labour', label: 'Labour / Contractor Charges' },
  { value: 'transportation', label: 'Transportation charges' },
  { value: 'fuel', label: 'Fuel expenses' },
  { value: 'accommodation', label: 'Accommodation expenses' },
  { value: 'tools', label: 'Tools charges' },
  { value: 'stationery', label: 'Stationery' },
  { value: 'travel', label: 'Travel expenses' },
  { value: 'food', label: 'Food expenses' },
  { value: 'custom', label: 'Custom expense' },
];

export default function ProjectDetail() {
  const { id: projectId } = useParams();
  const navigate = useNavigate();
  const { user, isSuperAdmin, isSiteSupervisor, isAccounts } = useAuthStore();

  const [project, setProject] = useState(null);
  const [summary, setSummary] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');
  const [isLoading, setIsLoading] = useState(true);

  // Module States
  const [attendanceDate, setAttendanceDate] = useState(dayjs().format('YYYY-MM-DD'));
  const [attendanceEditAccess, setAttendanceEditAccess] = useState({ canSupervisorEditDate: false, unlockedDates: [] });
  const [pettyCashEditAccess, setPettyCashEditAccess] = useState({ canSupervisorEditDate: false, unlockedDates: [] });
  const [expenseTargetDate, setExpenseTargetDate] = useState('');
  const [editingExpenseTx, setEditingExpenseTx] = useState(null);

  const [attendanceData, setAttendanceData] = useState({ entries: [] });
  const [labourSummary, setLabourSummary] = useState([]);
  const [labourSummaryTotals, setLabourSummaryTotals] = useState(null);
  const [attendanceSubTab, setAttendanceSubTab] = useState('daily');
  const [paymentSummaryDate, setPaymentSummaryDate] = useState(dayjs().format('YYYY-MM-DD'));

  const [workersList, setWorkersList] = useState([]);
  const [workerSearchQuery, setWorkerSearchQuery] = useState('');
  const [globalWorkerResults, setGlobalWorkerResults] = useState([]);
  const [isSearchingWorker, setIsSearchingWorker] = useState(false);
  const [isAttendanceLoading, setIsAttendanceLoading] = useState(false);
  const [isSavingAttendance, setIsSavingAttendance] = useState(false);
  const [isWorkerModalOpen, setIsWorkerModalOpen] = useState(false);
  const [isCreatingWorker, setIsCreatingWorker] = useState(false);
  const [newWorkerForm, setNewWorkerForm] = useState({ name: '', phone: '', skill: 'General', dailyRate: 800, workerType: 'daily_wage', vendorName: '' });

  const calcRentalDays = (acqDate, retDate) => {
    if (!acqDate || !retDate) return 1;
    const d1 = dayjs(acqDate).startOf('day');
    const d2 = dayjs(retDate).startOf('day');
    if (!d1.isValid() || !d2.isValid()) return 1;
    return Math.max(1, d2.diff(d1, 'day'));
  };

  const [purchases, setPurchases] = useState(null);
  const [isPurchasesLoading, setIsPurchasesLoading] = useState(false);
  const [isPurchaseModalOpen, setIsPurchaseModalOpen] = useState(false);
  const [isSubmittingPurchase, setIsSubmittingPurchase] = useState(false);
  const [purchaseForm, setPurchaseForm] = useState({
    category: 'material',
    subDivision: 'General',
    description: '',
    amount: '',
    isMaterialPurchase: false,
    isRental: false,
    useRentalCalc: false,
    perDayRental: '',
    acquiredDate: dayjs().format('YYYY-MM-DD'),
    returnDate: '',
    selectedItemId: '',
    isNewMaterial: false,
    materialName: '',
    materialUnit: 'Bags',
    materialQuantity: '',
    materialUnitCost: '',
    selectedWorkerId: '',
    isNewWorker: false,
    newWorkerName: '',
    newWorkerPhone: '',
    newWorkerSkill: 'General',
    newWorkerType: 'contractor',
    newWorkerDailyRate: '',
    newWorkerVendorName: ''
  });
  const [purchaseFile, setPurchaseFile] = useState(null);

  const [pettyCash, setPettyCash] = useState(null);
  const [ledgerTransactions, setLedgerTransactions] = useState([]);
  const [selectedTransactionDetail, setSelectedTransactionDetail] = useState(null);
  const [ledgerFilter, setLedgerFilter] = useState('all');
  const [ledgerDate, setLedgerDate] = useState('');
  const [ledgerPage, setLedgerPage] = useState(1);
  const [ledgerPagination, setLedgerPagination] = useState({ page: 1, limit: 30, total: 0, totalPages: 1, hasMore: false });
  const [isPettyCashLoading, setIsPettyCashLoading] = useState(false);
  const [refillRequests, setRefillRequests] = useState([]);
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [isSubmittingExpense, setIsSubmittingExpense] = useState(false);
  const [availablePettyCashBalances, setAvailablePettyCashBalances] = useState([]);
  const [expenseForm, setExpenseForm] = useState({
    category: 'material',
    sourceProjectId: '',
    subDivision: 'General',
    customCategoryName: '',
    description: '',
    amount: '',
    isMaterialPurchase: false,
    useRentalCalc: false,
    perDayRental: '',
    acquiredDate: dayjs().format('YYYY-MM-DD'),
    returnDate: '',
    selectedItemId: '',
    isNewMaterial: false,
    materialName: '',
    materialUnit: 'Bags',
    materialQuantity: '',
    materialUnitCost: '',
    selectedWorkerId: '',
    isNewWorker: false,
    newWorkerName: '',
    newWorkerPhone: '',
    newWorkerSkill: 'General',
    newWorkerType: 'contractor',
    newWorkerDailyRate: '',
    newWorkerVendorName: ''
  });
  const [expenseFile, setExpenseFile] = useState(null);

  const [isRefillModalOpen, setIsRefillModalOpen] = useState(false);
  const [isSubmittingRefill, setIsSubmittingRefill] = useState(false);
  const [approvingRefillId, setApprovingRefillId] = useState(null);
  const [refillForm, setRefillForm] = useState({ requestedAmount: '', reason: '' });
  const [openingBalanceForm, setOpeningBalanceForm] = useState('');
  const [isOpeningModalOpen, setIsOpeningModalOpen] = useState(false);
  const [isSettingOpeningBalance, setIsSettingOpeningBalance] = useState(false);
  const [isSeedModalOpen, setIsSeedModalOpen] = useState(false);
  const [isDirectRefillModalOpen, setIsDirectRefillModalOpen] = useState(false);
  const [isSubmittingDirectRefill, setIsSubmittingDirectRefill] = useState(false);
  const [directRefillForm, setDirectRefillForm] = useState({ amount: '', reason: '' });

  const [materials, setMaterials] = useState(null);
  const [materialSubDivisionFilter, setMaterialSubDivisionFilter] = useState('all');
  const [isMaterialsLoading, setIsMaterialsLoading] = useState(false);
  const [isMaterialModalOpen, setIsMaterialModalOpen] = useState(false);
  const [isSubmittingMaterial, setIsSubmittingMaterial] = useState(false);
  const [materialForm, setMaterialForm] = useState({
    selectedItemId: '',
    isNewMaterial: false,
    itemName: '',
    subDivision: 'General',
    source: 'site_stock',
    useRentalCalc: false,
    unit: 'Bags',
    quantity: '',
    unitCost: '',
    perDayRental: '',
    acquiredDate: dayjs().format('YYYY-MM-DD'),
    returnDate: '',
    totalValue: '',
    remarks: '',
    date: dayjs().format('YYYY-MM-DD')
  });
  const [isUsageModalOpen, setIsUsageModalOpen] = useState(false);
  const [selectedUsageItem, setSelectedUsageItem] = useState(null);
  const [usageFormData, setUsageFormData] = useState({ quantity: '', reason: '', date: dayjs().format('YYYY-MM-DD') });
  const [isSubmittingUsage, setIsSubmittingUsage] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [selectedHistoryItem, setSelectedHistoryItem] = useState(null);

  const [execution, setExecution] = useState(null);
  const [executionTools, setExecutionTools] = useState([]);
  const [toolNameInput, setToolNameInput] = useState('');
  const [toolQtyInput, setToolQtyInput] = useState(1);

  const [closure, setClosure] = useState(null);
  const [isStartingClosure, setIsStartingClosure] = useState(false);
  const [isSavingClosure, setIsSavingClosure] = useState(false);
  const [wastePhotosFiles, setWastePhotosFiles] = useState([]);
  const [rentedToolPhotoFile, setRentedToolPhotoFile] = useState(null);
  const [sitePhotosFiles, setSitePhotosFiles] = useState([]);
  const [labourPaymentFile, setLabourPaymentFile] = useState(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const [isExportingSeedData, setIsExportingSeedData] = useState(false);

  // Edit Project Details State (Admin / Project Manager)
  const [isEditProjectModalOpen, setIsEditProjectModalOpen] = useState(false);
  const [isGeoSettingsModalOpen, setIsGeoSettingsModalOpen] = useState(false);
  const [isSavingProject, setIsSavingProject] = useState(false);
  const [assignableStaff, setAssignableStaff] = useState({ projectManagers: [], siteSupervisors: [] });
  const [editProjectForm, setEditProjectForm] = useState({
    name: '',
    code: '',
    clientName: '',
    location: '',
    status: 'upcoming',
    startDate: '',
    endDate: '',
    assignedManager: '',
    assignedSupervisor: '',
    assignedSupervisors: [],
    description: '',
    remarks: '',
    coordinates: {
      latitude: '',
      longitude: '',
      radiusMeters: 200,
      address: '',
    }
  });

  const handleOpenEditProject = async () => {
    if (!project) return;
    setEditProjectForm({
      name: project.name || '',
      code: project.code || '',
      clientName: project.clientName || '',
      location: project.location || '',
      status: project.status || 'upcoming',
      startDate: project.startDate ? dayjs(project.startDate).format('YYYY-MM-DD') : '',
      endDate: project.endDate ? dayjs(project.endDate).format('YYYY-MM-DD') : '',
      assignedManager: project.assignedManager?._id || project.assignedManager || '',
      assignedSupervisor: project.assignedSupervisor?._id || project.assignedSupervisor || '',
      assignedSupervisors: (project.assignedSupervisors || []).map(s => s._id || s),
      description: project.description || '',
      remarks: project.remarks || '',
      coordinates: {
        latitude: project.coordinates?.latitude ?? '',
        longitude: project.coordinates?.longitude ?? '',
        radiusMeters: project.coordinates?.radiusMeters || 200,
        address: project.coordinates?.address || project.location || '',
      }
    });

    setIsEditProjectModalOpen(true);

    try {
      const res = await api.get('/projects/staff/assignable');
      const d = res.data?.data;
      if (d) {
        setAssignableStaff({
          projectManagers: d.projectManagers || d.managers || [],
          siteSupervisors: d.siteSupervisors || d.supervisors || [],
        });
      }
    } catch {
      try {
        const uRes = await api.get('/admin/users');
        const allUsers = uRes.data?.data || [];
        setAssignableStaff({
          projectManagers: allUsers.filter(u => u.role === 'project_manager'),
          siteSupervisors: allUsers.filter(u => u.role === 'site_supervisor'),
        });
      } catch (err2) {
        console.warn('Could not load staff list', err2);
      }
    }
  };

  const handleSaveProject = async (e) => {
    e.preventDefault();
    if (!editProjectForm.name.trim()) {
      alert('Project Name is required.');
      return;
    }
    if (!editProjectForm.code.trim()) {
      alert('Project Code is required.');
      return;
    }

    setIsSavingProject(true);
    try {
      const payload = {
        name: editProjectForm.name.trim(),
        code: editProjectForm.code.trim().toUpperCase(),
        clientName: editProjectForm.clientName.trim(),
        location: editProjectForm.location.trim(),
        status: editProjectForm.status,
        startDate: editProjectForm.startDate || null,
        endDate: editProjectForm.endDate || null,
        assignedManager: editProjectForm.assignedManager || null,
        assignedSupervisor: editProjectForm.assignedSupervisors?.[0] || editProjectForm.assignedSupervisor || null,
        assignedSupervisors: editProjectForm.assignedSupervisors || [],
        description: editProjectForm.description,
        remarks: editProjectForm.remarks,
      };

      if (editProjectForm.coordinates.latitude !== '' && editProjectForm.coordinates.latitude != null) {
        payload.coordinates = {
          latitude: Number(editProjectForm.coordinates.latitude),
          longitude: Number(editProjectForm.coordinates.longitude),
          radiusMeters: Number(editProjectForm.coordinates.radiusMeters) || 200,
          address: editProjectForm.coordinates.address || editProjectForm.location || '',
        };
      }

      const res = await api.put(`/projects/${projectId}`, payload);
      setProject(res.data.data);
      setIsEditProjectModalOpen(false);
      await loadProjectData();
      alert('Project details updated successfully!');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update project details.');
    } finally {
      setIsSavingProject(false);
    }
  };

  useEffect(() => {
    loadProjectData();
  }, [projectId]);

  const loadProjectData = async () => {
    setIsLoading(true);
    try {
      const [projRes, sumRes] = await Promise.all([
        api.get(`/projects/${projectId}`),
        api.get(`/projects/${projectId}/summary`),
      ]);
      setProject(projRes.data.data);
      setSummary(sumRes.data.data);
    } catch (err) {
      console.error('Failed to load project details', err);
    } finally {
      setIsLoading(false);
    }
  };

  const [exportModalConfig, setExportModalConfig] = useState({
    isOpen: false,
    reportType: 'pettycash',
    title: 'Export Report',
  });

  const openExportModal = (reportType, title) => {
    setExportModalConfig({
      isOpen: true,
      reportType,
      title,
    });
  };

  const handleExportFile = async (endpoint, fileName, mimeType = 'application/pdf') => {
    try {
      const token = localStorage.getItem('hygge_token');
      const apiBase = import.meta.env.VITE_API_URL || '/api';
      const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
      const directDownloadUrl = `${apiBase}${cleanEndpoint}${cleanEndpoint.includes('?') ? '&' : '?'}token=${encodeURIComponent(token || '')}`;

      // 1. Android APK Native Handling
      if (Capacitor.isNativePlatform()) {
        // Option A: Try native AppUpdater downloadPdf plugin method
        try {
          const AppUpdater = registerPlugin('AppUpdater');
          if (AppUpdater && typeof AppUpdater.downloadPdf === 'function') {
            await AppUpdater.downloadPdf({
              url: directDownloadUrl,
              fileName: fileName,
            });
            alert(`Download started for "${fileName}"!\n\nPlease check your phone's notification bar and Downloads folder.`);
            return;
          }
        } catch (nativeErr) {
          console.warn('[Export] Native download method not available in current APK binary:', nativeErr);
        }

        // Option B: Web Share API (allows saving to Downloads/Drive/WhatsApp)
        try {
          const res = await api.get(cleanEndpoint, { responseType: 'blob' });
          const file = new File([res.data], fileName, { type: mimeType });
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({
              files: [file],
              title: fileName,
            });
            return;
          }
        } catch (shareErr) {
          console.warn('[Export] Web Share failed or dismissed:', shareErr);
        }

        // Option C: Open in external system browser (Chrome) with token parameter
        window.open(directDownloadUrl, '_system');
        return;
      }

      // 2. Standard Web Browser Flow (Desktop / Web Mobile)
      const res = await api.get(cleanEndpoint, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: mimeType });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }, 200);
    } catch (err) {
      console.error('[Export] Error downloading file:', err);
      alert(err.response?.data?.message || 'Failed to download export file. Please try again.');
    }
  };

  const handleExportPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      await handleExportFile(`/exports/project/${projectId}/pdf`, `Project_Summary_${project?.code || projectId}.pdf`, 'application/pdf');
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleExportSummaryExcel = async () => {
    if (isExportingExcel) return;
    setIsExportingExcel(true);
    try {
      await handleExportFile(
        `/exports/project/${projectId}/excel`,
        `Project_Summary_${project?.code || projectId}_${dayjs().format('YYYYMMDD')}.xlsx`,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
    } finally {
      setIsExportingExcel(false);
    }
  };

  const handleExportSeedData = async () => {
    if (isExportingSeedData) return;
    setIsExportingSeedData(true);
    try {
      await handleExportFile(
        `/projects/${projectId}/seed/export`,
        `Seed_Data_${project?.code || projectId}_${dayjs().format('YYYYMMDD')}.xlsx`,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
      );
    } finally {
      setIsExportingSeedData(false);
    }
  };

  const loadProjectWorkers = async () => {
    try {
      const workRes = await api.get(`/workers?projectId=${projectId}`);
      setWorkersList(workRes.data.data || []);
    } catch (err) {
      console.error('Failed to load project workers', err);
    }
  };

  // Load modules on tab switch
  useEffect(() => {
    if (activeTab === 'attendance') {
      loadAttendance();
    }
    if (activeTab === 'purchases') {
      loadPurchases();
      if (!materials) loadMaterials();
      if (workersList.length === 0) loadProjectWorkers();
    }
    if (activeTab === 'pettycash') {
      loadPettyCash();
      if (!materials) loadMaterials();
      if (workersList.length === 0) loadProjectWorkers();
    }
    if (activeTab === 'materials') loadMaterials();
    if (activeTab === 'execution') loadExecution();
    if (activeTab === 'closure') loadClosure();
  }, [activeTab, attendanceDate]);

  // Listen for global top-right Refresh button click
  useEffect(() => {
    const onGlobalRefresh = () => {
      loadProjectData();
      if (activeTab === 'attendance') loadAttendance();
      if (activeTab === 'purchases') loadPurchases();
      if (activeTab === 'pettycash') loadPettyCash();
      if (activeTab === 'materials') loadMaterials();
      if (activeTab === 'execution') loadExecution();
      if (activeTab === 'closure') loadClosure();
    };
    window.addEventListener('hygge:refresh', onGlobalRefresh);
    return () => window.removeEventListener('hygge:refresh', onGlobalRefresh);
  }, [projectId, activeTab, attendanceDate, ledgerFilter, ledgerDate, ledgerPage, paymentSummaryDate]);

  // Load labour summary when subtab or filter date changes
  useEffect(() => {
    if (activeTab === 'attendance' && attendanceSubTab === 'labour') {
      loadLabourSummary();
    }
  }, [attendanceSubTab, paymentSummaryDate]);

  useEffect(() => {
    if (activeTab === 'pettycash') loadPettyCash();
  }, [ledgerFilter, ledgerDate, ledgerPage]);

  // Live master worker search with debounce
  useEffect(() => {
    if (!workerSearchQuery || !workerSearchQuery.trim()) {
      setGlobalWorkerResults([]);
      setIsSearchingWorker(false);
      return;
    }
    setIsSearchingWorker(true);
    const delayTimer = setTimeout(async () => {
      try {
        const res = await api.get(`/workers?search=${encodeURIComponent(workerSearchQuery.trim())}`);
        setGlobalWorkerResults(res.data.data || []);
      } catch (err) {
        console.error('Worker search failed', err);
      } finally {
        setIsSearchingWorker(false);
      }
    }, 250);

    return () => clearTimeout(delayTimer);
  }, [workerSearchQuery]);

  // --- ATTENDANCE ---
  const loadLabourSummary = async () => {
    try {
      const dateParam = paymentSummaryDate === 'all' ? 'all' : paymentSummaryDate;
      const labRes = await api.get(`/projects/${projectId}/attendance/labour-summary?date=${dateParam}`);
      setLabourSummary(labRes.data.data || []);
      setLabourSummaryTotals(labRes.data.totals || null);
    } catch (err) {
      console.error('Failed to load labour summary', err);
    }
  };

  const loadAttendance = async () => {
    setIsAttendanceLoading(true);
    try {
      const targetDate = attendanceDate;
      const dateParam = paymentSummaryDate === 'all' ? 'all' : paymentSummaryDate;

      const [attRes, workRes, labRes] = await Promise.all([
        api.get(`/projects/${projectId}/attendance?date=${targetDate}`),
        api.get(`/workers?projectId=${projectId}`),
        api.get(`/projects/${projectId}/attendance/labour-summary?date=${dateParam}`),
      ]);
      setAttendanceData(attRes.data.data || { entries: [] });
      setWorkersList(workRes.data.data || []);
      setLabourSummary(labRes.data.data || []);
      setLabourSummaryTotals(labRes.data.totals || null);
    } catch (err) {
      console.error('Failed to load attendance records', err);
    } finally {
      setIsAttendanceLoading(false);
    }
  };

  const handleAddWorkerToToday = (workerToAdd) => {
    const worker = workerToAdd;
    if (!worker) return;

    const workerId = worker._id;
    if (attendanceData.entries.some(e => (e.worker?._id || e.worker) === workerId)) {
      alert(`Worker "${worker.name}" is already added to today's attendance roster!`);
      return;
    }

    setAttendanceData(prev => ({
      ...prev,
      entries: [
        ...prev.entries,
        {
          worker,
          timeIn: '09:00',
          timeOut: '18:00',
          dutyType: 'full_day',
          dutyHours: 8,
          remarks: '',
          isPaid: false,
          amountPaid: 0
        }
      ]
    }));

    // Ensure worker is in workersList
    if (!workersList.some(w => w._id === workerId)) {
      setWorkersList(prev => [...prev, worker]);
    }
    setWorkerSearchQuery('');
  };

  const handleSaveAttendance = async () => {
    setIsSavingAttendance(true);
    try {
      const targetDate = attendanceDate;

      const formattedEntries = attendanceData.entries.map(e => ({
        worker: e.worker?._id || e.worker,
        timeIn: e.timeIn || '09:00',
        timeOut: e.timeOut || '18:00',
        dutyType: e.dutyType || 'full_day',
        dutyHours: e.dutyHours ? Number(e.dutyHours) : 8,
        remarks: e.remarks || '',
        isPaid: Boolean(e.amountPaid && Number(e.amountPaid) > 0),
        amountPaid: e.amountPaid ? Number(e.amountPaid) : 0,
        paymentSource: e.paymentSource || 'petty_cash',
      }));

      await api.post(`/projects/${projectId}/attendance`, {
        date: targetDate,
        entries: formattedEntries
      });
      alert('Attendance saved successfully!');
      loadAttendance();
      if (attendanceSubTab === 'labour') {
        loadLabourSummary();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save attendance');
    } finally {
      setIsSavingAttendance(false);
    }
  };

  const handleCreateWorker = async (e) => {
    if (e) e.preventDefault();
    if (isCreatingWorker) return;
    try {
      setIsCreatingWorker(true);
      const res = await api.post('/workers', { ...newWorkerForm, projectId });
      const worker = res.data.data;

      setIsWorkerModalOpen(false);
      setNewWorkerForm({ name: '', phone: '', skill: 'General', dailyRate: 800, workerType: 'daily_wage', vendorName: '' });
      setWorkerSearchQuery('');

      // Auto add newly created or linked worker directly to today's attendance table without wiping existing list!
      setAttendanceData(prev => {
        const existingEntries = prev?.entries || [];
        if (existingEntries.some(ent => (ent.worker?._id || ent.worker) === worker._id)) {
          return prev;
        }
        return {
          ...prev,
          entries: [
            ...existingEntries,
            {
              worker,
              timeIn: '09:00',
              timeOut: '18:00',
              dutyType: 'full_day',
              dutyHours: 8,
              remarks: '',
              isPaid: false,
              amountPaid: 0
            }
          ]
        };
      });

      // Add to workers list in state so autocomplete keeps it
      setWorkersList(prev => prev.some(w => w._id === worker._id) ? prev : [...prev, worker]);

      alert(res.data.message || `Worker "${worker.name}" created and added to today's attendance list!`);
      // NOTE: Do not call loadAttendance() here as it would reload from DB and overwrite unsaved in-memory attendance!
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to create worker');
    } finally {
      setIsCreatingWorker(false);
    }
  };

  // --- PURCHASES ---
  const loadPurchases = async () => {
    setIsPurchasesLoading(true);
    try {
      const res = await api.get(`/projects/${projectId}/purchases`);
      setPurchases(res.data.data || []);
    } catch (err) {
      console.error(err);
      setPurchases(prev => prev || []);
    } finally {
      setIsPurchasesLoading(false);
    }
  };

  const handleAddPurchase = async (e) => {
    e.preventDefault();
    if (isSubmittingPurchase) return;
    const isRent = Boolean(purchaseForm.isRental || purchaseForm.category === 'Rental' || purchaseForm.category === 'tools_rental' || purchaseForm.category === 'rental');
    const isLabourPurchase = purchaseForm.category === 'labour' || purchaseForm.category === 'contract_labour' || purchaseForm.category === 'Labour / Contractor Charges' || purchaseForm.category === 'Subcontractor & Services' || Boolean(purchaseForm.selectedWorkerId || purchaseForm.isNewWorker);
    const OPTIONAL_INVOICE_PURCHASE = ['labour', 'contract_labour', 'Labour / Contractor Charges', 'Subcontractor & Services', 'tools_rental', 'rental', 'Rental', 'travel', 'Travel expenses', 'accommodation', 'Accommodation expenses', 'transportation', 'Transportation charges'];
    const isInvoiceOptional = OPTIONAL_INVOICE_PURCHASE.includes(purchaseForm.category) || Boolean(purchaseForm.selectedWorkerId || purchaseForm.isNewWorker);
    if (!isInvoiceOptional && !purchaseFile) {
      alert('Invoice image/document is required for this purchase category!');
      return;
    }
    if (purchaseForm.isNewWorker && !purchaseForm.newWorkerName?.trim()) {
      alert('Please enter the new Worker / Contractor Name (or select an existing worker).');
      return;
    }
    const useCalc = isRent && Boolean(purchaseForm.useRentalCalc);
    const formData = new FormData();
    formData.append('category', purchaseForm.category);
    formData.append('subDivision', purchaseForm.subDivision || 'General');
    formData.append('purchaseType', isRent ? 'rental' : (isLabourPurchase ? 'contract_labour' : 'direct_expense'));
    formData.append('description', purchaseForm.description);
    formData.append('amount', purchaseForm.amount);
    formData.append('isMaterialPurchase', purchaseForm.isMaterialPurchase);
    formData.append('isRental', isRent ? 'true' : 'false');
    if (purchaseForm.selectedWorkerId) {
      formData.append('selectedWorkerId', purchaseForm.selectedWorkerId);
    } else if (purchaseForm.isNewWorker && purchaseForm.newWorkerName?.trim()) {
      formData.append('isNewWorker', 'true');
      formData.append('newWorkerName', purchaseForm.newWorkerName.trim());
      if (purchaseForm.newWorkerPhone) formData.append('newWorkerPhone', purchaseForm.newWorkerPhone.trim());
      if (purchaseForm.newWorkerSkill) formData.append('newWorkerSkill', purchaseForm.newWorkerSkill.trim());
      if (purchaseForm.newWorkerType) formData.append('newWorkerType', purchaseForm.newWorkerType);
      if (purchaseForm.newWorkerDailyRate !== '') formData.append('newWorkerDailyRate', purchaseForm.newWorkerDailyRate);
      if (purchaseForm.newWorkerVendorName) formData.append('newWorkerVendorName', purchaseForm.newWorkerVendorName.trim());
    }
    if (useCalc) {
      if (purchaseForm.perDayRental) formData.append('perDayRental', purchaseForm.perDayRental);
      if (purchaseForm.acquiredDate) formData.append('acquiredDate', purchaseForm.acquiredDate);
      if (purchaseForm.returnDate) formData.append('returnDate', purchaseForm.returnDate);
    }
    if (purchaseForm.isMaterialPurchase) {
      if (purchaseForm.selectedItemId) {
        formData.append('selectedItemId', purchaseForm.selectedItemId);
      }
      formData.append('materialName', purchaseForm.materialName || purchaseForm.category);
      formData.append('materialUnit', purchaseForm.materialUnit || 'Bags');
      formData.append('materialQuantity', purchaseForm.materialQuantity || 1);
      const unitCost = useCalc && purchaseForm.perDayRental
        ? purchaseForm.perDayRental
        : (purchaseForm.materialUnitCost || (purchaseForm.materialQuantity ? (Number(purchaseForm.amount) / Number(purchaseForm.materialQuantity)).toFixed(2) : purchaseForm.amount));
      formData.append('materialUnitCost', unitCost);
    }
    if (purchaseFile) {
      formData.append('invoiceImage', purchaseFile);
    }

    try {
      setIsSubmittingPurchase(true);
      await api.post(`/projects/${projectId}/purchases`, formData);
      const createdNewWorker = Boolean(purchaseForm.isNewWorker && purchaseForm.newWorkerName?.trim());
      setIsPurchaseModalOpen(false);
      setPurchaseForm({
        category: 'material',
        subDivision: 'General',
        description: '',
        amount: '',
        isMaterialPurchase: false,
        isRental: false,
        useRentalCalc: false,
        perDayRental: '',
        acquiredDate: dayjs().format('YYYY-MM-DD'),
        returnDate: '',
        selectedItemId: '',
        isNewMaterial: false,
        materialName: '',
        materialUnit: 'Bags',
        materialQuantity: '',
        materialUnitCost: '',
        selectedWorkerId: '',
        isNewWorker: false,
        newWorkerName: '',
        newWorkerPhone: '',
        newWorkerSkill: 'General',
        newWorkerType: 'contractor',
        newWorkerDailyRate: '',
        newWorkerVendorName: ''
      });
      setPurchaseFile(null);
      loadPurchases();
      loadMaterials();
      loadProjectData();
      if (createdNewWorker) loadProjectWorkers();
      alert('Direct company purchase recorded successfully! Material inventory updated without affecting petty cash.');
    } catch (err) {
      console.error('Failed to add direct purchase:', err.response?.data || err);
      alert(err.response?.data?.message || 'Failed to add purchase');
    } finally {
      setIsSubmittingPurchase(false);
    }
  };

  // --- PETTY CASH ---
  const loadPettyCash = async () => {
    setIsPettyCashLoading(true);
    try {
      const baseParams = ledgerDate ? `date=${encodeURIComponent(ledgerDate)}` : `range=${ledgerFilter}`;
      const params = `${baseParams}&page=${ledgerPage}&limit=30`;
      const res = await api.get(`/projects/${projectId}/pettycash?${params}`);
      setPettyCash(res.data.data.pettyCash);
      setLedgerTransactions(res.data.data.filteredTransactions || []);
      setRefillRequests(res.data.data.refillRequests);
      if (res.data.data.pagination) {
        setLedgerPagination(res.data.data.pagination);
      }
      loadAvailablePettyCashBalances();
    } catch (err) {
      console.error(err);
    } finally {
      setIsPettyCashLoading(false);
    }
  };

  const loadAvailablePettyCashBalances = async () => {
    try {
      const res = await api.get(`/projects/${projectId}/pettycash/available-balances`, { skipCache: true });
      if (res.data?.success) {
        setAvailablePettyCashBalances(res.data.data || []);
      }
    } catch (err) {
      console.error('Failed to load available petty cash balances', err);
    }
  };

  const handleSetOpeningBalance = async () => {
    if (isSettingOpeningBalance) return;
    try {
      setIsSettingOpeningBalance(true);
      await api.post(`/projects/${projectId}/pettycash/opening`, { amount: openingBalanceForm });
      setIsOpeningModalOpen(false);
      setOpeningBalanceForm('');
      loadPettyCash();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to set opening balance');
    } finally {
      setIsSettingOpeningBalance(false);
    }
  };

  const handleDirectRefill = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    if (isSubmittingDirectRefill) return;
    if (!directRefillForm.amount || Number(directRefillForm.amount) <= 0) {
      alert('Please enter a valid refill amount.');
      return;
    }
    try {
      setIsSubmittingDirectRefill(true);
      await api.post(`/projects/${projectId}/pettycash/refill`, directRefillForm);
      setIsDirectRefillModalOpen(false);
      setDirectRefillForm({ amount: '', reason: '' });
      loadPettyCash();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to refill petty cash');
    } finally {
      setIsSubmittingDirectRefill(false);
    }
  };

  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (isSubmittingExpense) return;
    const OPTIONAL_RECEIPT_PETTY_CASH = ['labour', 'tools_rental', 'rental', 'travel', 'accommodation', 'transportation'];
    const isReceiptOptional = OPTIONAL_RECEIPT_PETTY_CASH.includes(expenseForm.category);
    if (!isReceiptOptional && !expenseFile) {
      alert('Receipt image is mandatory for this expense category!');
      return;
    }

    const isMat = expenseForm.category === 'material' && Boolean(expenseForm.isMaterialPurchase);
    const isRentalPaid = expenseForm.category === 'tools_rental' || expenseForm.category === 'rental';
    if (isMat && !expenseForm.selectedItemId && (!expenseForm.materialName?.trim() || !expenseForm.materialQuantity || Number(expenseForm.materialQuantity) <= 0)) {
      alert('Please select an existing material or enter a new material name and a valid quantity (or uncheck "Track in Material Inventory").');
      return;
    }
    if (isRentalPaid && !expenseForm.selectedItemId && !expenseForm.materialName?.trim()) {
      alert('Please select the rented material/tool from site inventory (or choose "+ Register New Rental Item").');
      return;
    }
    if (expenseForm.category === 'labour' && expenseForm.isNewWorker && !expenseForm.newWorkerName?.trim()) {
      alert('Please enter the new Worker / Contractor Name (or select an existing worker).');
      return;
    }

    const formData = new FormData();
    formData.append('category', expenseForm.category);
    formData.append('subDivision', expenseForm.subDivision || 'General');
    formData.append('customCategoryName', expenseForm.customCategoryName);
    formData.append('description', expenseForm.description || (isRentalPaid && expenseForm.materialName ? `Rental paid: ${expenseForm.materialName}` : ''));
    formData.append('amount', expenseForm.amount);
    if (expenseForm.sourceProjectId && String(expenseForm.sourceProjectId) !== String(projectId)) {
      formData.append('sourceProjectId', expenseForm.sourceProjectId);
    }
    if (expenseTargetDate) {
      formData.append('date', expenseTargetDate);
    }
    if (expenseFile) {
      formData.append('receiptImage', expenseFile);
    }
    formData.append('isMaterialPurchase', isMat ? 'true' : 'false');
    formData.append('isRentalPayment', isRentalPaid ? 'true' : 'false');
    if (expenseForm.category === 'labour') {
      if (expenseForm.selectedWorkerId) {
        formData.append('selectedWorkerId', expenseForm.selectedWorkerId);
      } else if (expenseForm.isNewWorker && expenseForm.newWorkerName?.trim()) {
        formData.append('isNewWorker', 'true');
        formData.append('newWorkerName', expenseForm.newWorkerName.trim());
        if (expenseForm.newWorkerPhone) formData.append('newWorkerPhone', expenseForm.newWorkerPhone.trim());
        if (expenseForm.newWorkerSkill) formData.append('newWorkerSkill', expenseForm.newWorkerSkill.trim());
        if (expenseForm.newWorkerType) formData.append('newWorkerType', expenseForm.newWorkerType);
        if (expenseForm.newWorkerDailyRate !== '') formData.append('newWorkerDailyRate', expenseForm.newWorkerDailyRate);
        if (expenseForm.newWorkerVendorName) formData.append('newWorkerVendorName', expenseForm.newWorkerVendorName.trim());
      }
    }
    if (isMat || isRentalPaid) {
      if (expenseForm.selectedItemId) {
        formData.append('selectedItemId', expenseForm.selectedItemId);
      }
      if (expenseForm.materialName?.trim()) {
        formData.append('materialName', expenseForm.materialName.trim());
      }
      formData.append('materialUnit', expenseForm.materialUnit || 'Units');
      if (expenseForm.materialQuantity) {
        formData.append('materialQuantity', expenseForm.materialQuantity);
      }
      if (expenseForm.materialUnitCost) {
        formData.append('materialUnitCost', expenseForm.materialUnitCost);
      }
      if (isRentalPaid && expenseForm.useRentalCalc) {
        if (expenseForm.perDayRental) formData.append('perDayRental', expenseForm.perDayRental);
        if (expenseForm.acquiredDate) formData.append('acquiredDate', expenseForm.acquiredDate);
        if (expenseForm.returnDate) formData.append('returnDate', expenseForm.returnDate);
      }
    }

    try {
      setIsSubmittingExpense(true);
      await api.post(`/projects/${projectId}/pettycash/expenses`, formData);
      const createdNewWorker = Boolean(expenseForm.category === 'labour' && expenseForm.isNewWorker && expenseForm.newWorkerName?.trim());
      setIsExpenseModalOpen(false);
      setExpenseTargetDate('');
      setExpenseForm({
        category: 'material',
        sourceProjectId: '',
        subDivision: 'General',
        customCategoryName: '',
        description: '',
        amount: '',
        isMaterialPurchase: false,
        useRentalCalc: false,
        perDayRental: '',
        acquiredDate: dayjs().format('YYYY-MM-DD'),
        returnDate: '',
        selectedItemId: '',
        isNewMaterial: false,
        materialName: '',
        materialUnit: 'Bags',
        materialQuantity: '',
        materialUnitCost: '',
        selectedWorkerId: '',
        isNewWorker: false,
        newWorkerName: '',
        newWorkerPhone: '',
        newWorkerSkill: 'General',
        newWorkerType: 'contractor',
        newWorkerDailyRate: '',
        newWorkerVendorName: ''
      });
      setExpenseFile(null);
      loadPettyCash();
      loadProjectData();
      if (createdNewWorker) loadProjectWorkers();
      if (isMat || isRentalPaid) {
        loadMaterials();
        loadProjectData();
      }
    } catch (err) {
      if (err.response?.status === 402) {
        setIsExpenseModalOpen(false);
        setIsRefillModalOpen(true);
        setRefillForm({ requestedAmount: expenseForm.amount, reason: `Insufficient funds for ${expenseForm.category} expense` });
      } else {
        alert(err.response?.data?.message || 'Failed to add expense');
      }
    } finally {
      setIsSubmittingExpense(false);
    }
  };

  const handleRequestRefill = async (e) => {
    e.preventDefault();
    if (isSubmittingRefill) return;
    try {
      setIsSubmittingRefill(true);
      await api.post(`/projects/${projectId}/pettycash/refill-request`, refillForm);
      setIsRefillModalOpen(false);
      setRefillForm({ requestedAmount: '', reason: '' });
      loadPettyCash();
      alert('Cash refill request submitted to Admin/Accounts!');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to request refill');
    } finally {
      setIsSubmittingRefill(false);
    }
  };

  const handleApproveRefill = async (requestId) => {
    if (approvingRefillId) return;
    try {
      setApprovingRefillId(requestId);
      await api.put(`/pettycash/refill-request/${requestId}/approve`, {});
      loadPettyCash();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to approve refill');
    } finally {
      setApprovingRefillId(null);
    }
  };

  // --- MATERIALS ---
  const loadMaterials = async () => {
    setIsMaterialsLoading(true);
    try {
      const res = await api.get(`/projects/${projectId}/materials`);
      setMaterials(res.data.data);
    } catch (err) {
      console.error(err);
    } finally {
      setIsMaterialsLoading(false);
    }
  };

  const openMaterialUsageModal = (item) => {
    if (project?.status === 'on_hold' && !isSuperAdmin()) {
      alert('This project is currently on hold. Material usage recording is locked.');
      return;
    }
    setSelectedUsageItem(item);
    setUsageFormData({ quantity: '', reason: '', date: dayjs().format('YYYY-MM-DD') });
    setIsUsageModalOpen(true);
  };

  const handleSubmitMaterialUsage = async (e) => {
    if (e) e.preventDefault();
    if (!selectedUsageItem) return;
    const qty = Number(usageFormData.quantity);
    if (!qty || qty <= 0) {
      alert('Please enter a valid positive quantity.');
      return;
    }
    if (qty > selectedUsageItem.balance) {
      if (!window.confirm(`Warning: Quantity entered (${qty}) exceeds current available balance (${selectedUsageItem.balance} ${selectedUsageItem.unit || ''}). Do you want to proceed?`)) {
        return;
      }
    }
    try {
      setIsSubmittingUsage(true);
      await api.post(`/projects/${projectId}/materials/items/${selectedUsageItem._id}/usage`, {
        quantity: qty,
        reason: usageFormData.reason || 'Site consumption',
        date: usageFormData.date || dayjs().format('YYYY-MM-DD'),
      });
      setIsUsageModalOpen(false);
      setSelectedUsageItem(null);
      loadMaterials();
      alert(`Recorded ${qty} ${selectedUsageItem.unit || ''} usage for "${selectedUsageItem.itemName}".`);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to record material usage.');
    } finally {
      setIsSubmittingUsage(false);
    }
  };

  const openMaterialHistoryModal = (item) => {
    setSelectedHistoryItem(item);
    setIsHistoryModalOpen(true);
  };

  const handleAddMaterial = async (e) => {
    e.preventDefault();
    if (isSubmittingMaterial) return;
    // Validate: must have either an existing item selected OR new item name
    if (!materialForm.selectedItemId && !materialForm.itemName?.trim()) {
      alert('Please select an existing material from the dropdown, or choose "+ Register New Material Item" and enter a name.');
      return;
    }
    try {
      setIsSubmittingMaterial(true);
      const isRent = materialForm.source === 'rental';
      const useCalc = isRent && Boolean(materialForm.useRentalCalc);
      const payload = {
        ...materialForm,
        source: materialForm.source || 'site_stock',
        isRental: isRent,
        perDayRental: useCalc ? (materialForm.perDayRental || materialForm.unitCost) : '',
        acquiredDate: useCalc ? materialForm.acquiredDate : '',
        returnDate: useCalc ? materialForm.returnDate : '',
      };
      await api.post(`/projects/${projectId}/materials/items`, payload);
      setIsMaterialModalOpen(false);
      setMaterialForm({
        selectedItemId: '',
        isNewMaterial: false,
        itemName: '',
        subDivision: 'General',
        source: 'site_stock',
        useRentalCalc: false,
        unit: 'Bags',
        quantity: '',
        unitCost: '',
        perDayRental: '',
        acquiredDate: dayjs().format('YYYY-MM-DD'),
        returnDate: '',
        totalValue: '',
        remarks: '',
        date: dayjs().format('YYYY-MM-DD')
      });
      loadMaterials();
      loadProjectData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add material');
    } finally {
      setIsSubmittingMaterial(false);
    }
  };

  // --- EXECUTION ---
  const loadExecution = async () => {
    try {
      const res = await api.get(`/projects/${projectId}/execution`);
      setExecution(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateExecution = async (field, value) => {
    try {
      const updated = { ...execution, [field]: value };
      const res = await api.put(`/projects/${projectId}/execution`, updated);
      setExecution(res.data.data);
    } catch (err) {
      alert('Failed to update execution item');
    }
  };

  const handleAddTool = async () => {
    if (!toolNameInput) return;
    const updatedTools = [...(execution?.tools || []), { toolName: toolNameInput, quantity: Number(toolQtyInput) }];
    try {
      const res = await api.put(`/projects/${projectId}/execution`, { tools: updatedTools });
      setExecution(res.data.data);
      setToolNameInput('');
      setToolQtyInput(1);
    } catch (err) {
      alert('Failed to add tool');
    }
  };

  // --- CLOSURE ---
  const loadClosure = async () => {
    try {
      const res = await api.get(`/projects/${projectId}/closure`);
      setClosure(res.data.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleStartClosure = async () => {
    if (project?.status === 'on_hold' && !isSuperAdmin()) {
      alert('This project is currently on hold. Cannot start closure.');
      return;
    }
    if (!window.confirm('Start the official Site Closure Procedure for this project? This will unlock the formal 10-step handover and clearance checklist.')) {
      return;
    }
    try {
      setIsStartingClosure(true);
      const res = await api.post(`/projects/${projectId}/closure/start`);
      setClosure(res.data.data);
      alert('Site closure procedure initiated successfully!');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to start site closure procedure');
    } finally {
      setIsStartingClosure(false);
    }
  };

  const handleUpdateClosureText = async (field, val) => {
    if (project?.status === 'on_hold' && !isSuperAdmin()) {
      alert('This project is currently on hold. Operational changes are locked.');
      return;
    }
    try {
      const res = await api.put(`/projects/${projectId}/closure`, { [field]: val });
      setClosure(res.data.data);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update closure requirement');
    }
  };

  const handleSaveClosureMultipart = async (e) => {
    if (e) e.preventDefault();
    if (project?.status === 'on_hold' && !isSuperAdmin()) {
      alert('This project is currently on hold. Operational changes are locked.');
      return;
    }

    // Validation 1: Waste disposal mandatory image submission if YES
    const hasExistingWastePhotos = (closure?.wasteDisposal?.photoUrls?.length || 0) > 0;
    const hasNewWastePhotos = wastePhotosFiles.length > 0;
    if (closure?.wasteDisposal?.done && !hasExistingWastePhotos && !hasNewWastePhotos) {
      alert('Validation Error: Waste disposal requires at least one photographic proof when marked as YES (Site cleared). Please choose photo files to upload.');
      return;
    }

    // Validation 2: Labour Payment PDF check
    if (labourPaymentFile) {
      const isPdf = labourPaymentFile.type === 'application/pdf' || labourPaymentFile.name.toLowerCase().endsWith('.pdf');
      if (!isPdf) {
        alert('Validation Error: Labour payment document must be a PDF file.');
        return;
      }
    }

    // Validation 3: Completed site photos check (warn if less than 5)
    const totalSitePhotos = (closure?.completedSitePhotos?.length || 0) + sitePhotosFiles.length;
    if (sitePhotosFiles.length > 0 && totalSitePhotos < 5) {
      if (!window.confirm(`Notice: You have ${totalSitePhotos}/5 completed site photos. A minimum of 5 photos is required to fulfill requirement #4. Do you still want to proceed and save?`)) {
        return;
      }
    }

    try {
      setIsSavingClosure(true);
      const formData = new FormData();
      if (closure?.toolsList !== undefined) formData.append('toolsList', closure.toolsList);
      formData.append('wasteDisposalDone', closure?.wasteDisposal?.done ? 'true' : 'false');
      formData.append('rentedToolsReturnedDone', closure?.rentedToolsReturned?.done ? 'true' : 'false');
      if (closure?.pendingVendorPayments?.description !== undefined) {
        formData.append('pendingVendorPaymentsDesc', closure.pendingVendorPayments.description);
      }
      if (closure?.pendingVendorPayments?.amount !== undefined) {
        formData.append('pendingVendorPaymentsAmount', closure.pendingVendorPayments.amount);
      }
      if (closure?.balanceMaterials !== undefined) formData.append('balanceMaterials', closure.balanceMaterials);
      formData.append('electricalDbMarking', closure?.electricalDbMarking ? 'true' : 'false');
      if (closure?.materialTransfer?.destination) {
        formData.append('materialTransferDestination', closure.materialTransfer.destination);
      }
      if (closure?.materialTransfer?.destinationNote !== undefined) {
        formData.append('materialTransferNote', closure.materialTransfer.destinationNote);
      }
      if (closure?.pettyCashClosure?.finalAmount != null) {
        formData.append('pettyCashClosureFinalAmount', closure.pettyCashClosure.finalAmount);
      }
      if (closure?.labourPayment?.details !== undefined) {
        formData.append('labourPaymentDetails', closure.labourPayment.details);
      }

      // Append files
      wastePhotosFiles.forEach(f => formData.append('wastePhotos', f));
      if (rentedToolPhotoFile) formData.append('rentedToolPhoto', rentedToolPhotoFile);
      sitePhotosFiles.forEach(f => formData.append('sitePhotos', f));
      if (labourPaymentFile) formData.append('labourFile', labourPaymentFile);

      const res = await api.put(`/projects/${projectId}/closure`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setClosure(res.data.data);
      setWastePhotosFiles([]);
      setRentedToolPhotoFile(null);
      setSitePhotosFiles([]);
      setLabourPaymentFile(null);
      alert('Site closure requirements and uploaded files successfully saved!');
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save site closure');
    } finally {
      setIsSavingClosure(false);
    }
  };

  const handleRemoveClosurePhoto = async (photoUrl, type) => {
    if (project?.status === 'on_hold' && !isSuperAdmin()) {
      alert('This project is on hold. Modifications are locked.');
      return;
    }
    if (!window.confirm('Are you sure you want to remove this photograph?')) return;
    try {
      const field = type === 'site' ? 'removedSitePhoto' : 'removedWastePhoto';
      const res = await api.put(`/projects/${projectId}/closure`, { [field]: photoUrl });
      setClosure(res.data.data);
    } catch (err) {
      alert('Failed to remove photo');
    }
  };

  const handleToggleHoldFromDetail = async () => {
    if (!isSuperAdmin()) return;
    const isHold = project?.status === 'on_hold';
    const actionText = isHold ? 'resume this project to Ongoing' : 'put this project ON HOLD';
    if (!window.confirm(`Are you sure you want to ${actionText}?`)) return;
    try {
      const res = await api.put(`/projects/${projectId}/hold`);
      setProject(res.data.data);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update project hold status');
    }
  };

  const dailyAttendanceSummary = useMemo(() => {
    let totalWages = 0;
    let totalPaid = 0;
    let extra = 0;
    let balanceDue = 0;
    const entries = attendanceData.entries || [];

    entries.forEach(entry => {
      const rate = Number(entry.worker?.dailyRate || 0);
      const paid = Number(entry.amountPaid || 0);
      totalPaid += paid;

      if (rate > 0) {
        let multiplier = 1;
        if (entry.dutyType === 'half_day') multiplier = 0.5;
        else if (entry.dutyType === 'overtime') multiplier = 1.5;
        else if (entry.dutyType === 'custom_hours') multiplier = (Number(entry.dutyHours) || 8) / 8;

        const expectedWage = rate * multiplier;
        totalWages += expectedWage;

        const diff = paid - expectedWage;
        if (diff > 0) extra += diff;
        else if (diff < 0) balanceDue += Math.abs(diff);
      } else {
        // When daily rate is 0 (Contract, Permanent, or Unset):
        // Any amount paid is the direct wage/advance for today, NOT an "Extra" or "Overpayment"
        totalWages += paid;
      }
    });

    return {
      presentCount: entries.length,
      totalWages: Math.round(totalWages),
      totalPaid: Math.round(totalPaid),
      extra: Math.round(extra),
      balanceDue: Math.round(balanceDue),
      diff: Math.round(totalPaid - totalWages)
    };
  }, [attendanceData]);

  const unlockedPettyCashDateSet = useMemo(
    () => new Set((pettyCashEditAccess.unlockedDates || []).map((u) => u.targetDate)),
    [pettyCashEditAccess.unlockedDates]
  );

  if (isLoading || !project) {
    return <LoadingSpinner size="lg" text="Loading project details & workspace..." style={{ minHeight: '60vh' }} />;
  }

  const { financials } = summary || {};

  const timelineInfo = (() => {
    if (!project?.endDate && project?.daysRemaining == null) {
      return {
        shortText: project?.status === 'completed' ? 'Completed' : 'Active timeline',
        detailValue: 'N/A',
        color: '#64748B',
        isHighlighted: false,
      };
    }

    const days = project.daysRemaining != null
      ? Number(project.daysRemaining)
      : dayjs(project.endDate).startOf('day').diff(dayjs(project.status === 'completed' && project.completedAt ? project.completedAt : undefined).startOf('day'), 'day');

    if (project.status === 'completed') {
      if (days > 0) {
        const txt = `Took ${days} ${days === 1 ? 'day' : 'days'} less`;
        return { shortText: txt, detailValue: txt, color: '#059669', isHighlighted: true };
      }
      if (days < 0) {
        const extra = Math.abs(days);
        const txt = `Took ${extra} ${extra === 1 ? 'day' : 'days'} more`;
        return { shortText: txt, detailValue: txt, color: '#D97706', isHighlighted: true };
      }
      return { shortText: 'Completed on time', detailValue: 'Completed on time', color: '#059669', isHighlighted: true };
    }

    if (days < 0) {
      const overdue = Math.abs(days);
      const txt = `Overdue by ${overdue} ${overdue === 1 ? 'day' : 'days'} (Took ${overdue} ${overdue === 1 ? 'day' : 'days'} more)`;
      return { shortText: txt, detailValue: txt, color: '#DC2626', isHighlighted: true };
    }
    if (days === 0) {
      return { shortText: 'Due today', detailValue: 'Due today', color: '#D97706', isHighlighted: true };
    }
    const remTxt = `${days} ${days === 1 ? 'day' : 'days'} remaining`;
    return { shortText: remTxt, detailValue: remTxt, color: '#64748B', isHighlighted: false };
  })();

  const todayDateStr = dayjs().format('YYYY-MM-DD');
  const isAttendanceReadOnly = isSiteSupervisor() && attendanceDate !== todayDateStr && !attendanceEditAccess.canSupervisorEditDate;
  const canEditExpenseTx = (tx) => {
    if (!tx || tx.type !== 'expense' || pettyCash?.isClosed) return false;
    if (tx.description?.includes('[Attendance]') || tx.description?.includes('Labour wage payments on')) return false;
    if (!isSiteSupervisor()) return true;
    const txDateStr = dayjs(tx.date).format('YYYY-MM-DD');
    if (txDateStr === todayDateStr) return true;
    return unlockedPettyCashDateSet.has(txDateStr);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Back Button & Project Banner Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
        <button onClick={() => navigate('/projects')} className="btn btn-secondary btn-sm">
          <ArrowLeft size={16} />
          <span>Back to Projects</span>
        </button>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <Badge variant={project.status}>{project.status.replace('_', ' ')}</Badge>
          <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-brand)' }}>{project.code}</span>
        </div>
      </div>

      <Card style={{ backgroundColor: '#FFFFFF', padding: '16px 20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px' }}>
          <div>
            <h1 style={{ fontSize: 'clamp(19px, 3.5vw, 24px)', fontWeight: 700, margin: 0 }}>{project.name}</h1>
            <p className="text-muted" style={{ marginTop: '4px', fontSize: '13px' }}>
              Client: {project.clientName || 'N/A'} • Location: {project.location || 'N/A'}
            </p>
          </div>

          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            {!isSiteSupervisor() && (
              <>
                <button
                  type="button"
                  onClick={handleOpenEditProject}
                  className="btn btn-primary btn-sm"
                >
                  <Edit3 size={14} /> Edit Project
                </button>
                <button
                  type="button"
                  onClick={() => setIsGeoSettingsModalOpen(true)}
                  className="btn btn-outline btn-sm"
                  style={{
                    color: project.geoAttendance?.enabled === false ? '#DC2626' : 'var(--color-brand)',
                    borderColor: project.geoAttendance?.enabled === false ? '#FECACA' : '#CBD5E1',
                    backgroundColor: project.geoAttendance?.enabled === false ? '#FEF2F2' : '#FFFFFF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '5px'
                  }}
                  title="Configure supervisor geo-attendance settings"
                >
                  <Settings size={14} />
                  <span>Settings</span>
                  {project.geoAttendance?.enabled === false ? (
                    <span style={{ fontSize: '10px', backgroundColor: '#FEE2E2', color: '#DC2626', padding: '1px 5px', borderRadius: '4px', fontWeight: 700 }}>
                      OFF
                    </span>
                  ) : (
                    (project.geoAttendance?.disabledSupervisors?.length > 0) && (
                      <span style={{ fontSize: '10px', backgroundColor: '#FEF3C7', color: '#B45309', padding: '1px 5px', borderRadius: '4px', fontWeight: 700 }}>
                        {project.geoAttendance.disabledSupervisors.length} Exempt
                      </span>
                    )
                  )}
                </button>
                <button
                  type="button"
                  onClick={handleExportSeedData}
                  disabled={isExportingSeedData}
                  className="btn btn-outline btn-sm"
                  style={{
                    color: '#0284C7',
                    borderColor: '#BAE6FD',
                    backgroundColor: '#F0F9FF',
                    opacity: isExportingSeedData ? 0.7 : 1
                  }}
                  title="Export project data as a seed Excel file to seed another project"
                >
                  {isExportingSeedData ? <RefreshCw size={14} className="spin-icon" /> : <FileSpreadsheet size={14} />}
                  <span>{isExportingSeedData ? 'Exporting Seed...' : 'Export Seed Data'}</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={handleExportSummaryExcel}
              disabled={isExportingExcel}
              className="btn btn-outline btn-sm"
              style={{ opacity: isExportingExcel ? 0.7 : 1 }}
            >
              {isExportingExcel ? <RefreshCw size={14} className="spin-icon" /> : <FileSpreadsheet size={14} />}
              <span>{isExportingExcel ? 'Generating Excel...' : 'Export Excel Summary'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              className="btn btn-outline btn-sm"
              style={{ opacity: isExportingPdf ? 0.7 : 1 }}
            >
              {isExportingPdf ? <RefreshCw size={14} className="spin-icon" /> : <Download size={14} />}
              <span>{isExportingPdf ? 'Generating PDF...' : 'Export PDF Summary'}</span>
            </button>
          </div>
        </div>
      </Card>

      {/* On Hold Warning Banner */}
      {project.status === 'on_hold' && (
        <div style={{
          backgroundColor: '#FFFBEB',
          border: '2px solid #F59E0B',
          borderRadius: 'var(--radius-md)',
          padding: '16px 20px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          color: '#92400E',
          boxShadow: 'var(--shadow-sm)'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <AlertTriangle size={26} color="#D97706" style={{ flexShrink: 0 }} />
            <div>
              <div style={{ fontWeight: 700, fontSize: '15px' }}>
                PROJECT IS CURRENTLY ON HOLD
              </div>
              <div style={{ fontSize: '13px', marginTop: '2px' }}>
                This project is paused by administration. Site operations (recording attendance, petty cash expenses, material requests, and site closure) are temporarily locked.
              </div>
            </div>
          </div>
          {isSuperAdmin() && (
            <button
              onClick={handleToggleHoldFromDetail}
              className="btn btn-sm"
              style={{ backgroundColor: '#16A34A', color: '#FFF', flexShrink: 0 }}
            >
              <PlayCircle size={14} /> Resume Project
            </button>
          )}
        </div>
      )}

      {/* 9 Module Navigation Tabs */}
      <div className="tabs-header-wrapper">
        <div className="tabs-header">
          <button className={`tab-btn ${activeTab === 'overview' ? 'active' : ''}`} onClick={() => setActiveTab('overview')}>Overview</button>
          {!isSiteSupervisor() && (
            <button className={`tab-btn ${activeTab === 'location' ? 'active' : ''}`} onClick={() => setActiveTab('location')}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <MapPin size={14} /> Location & Tracking
              </span>
            </button>
          )}
          <button className={`tab-btn ${activeTab === 'attendance' ? 'active' : ''}`} onClick={() => setActiveTab('attendance')}>Attendance</button>
          <button className={`tab-btn ${activeTab === 'purchases' ? 'active' : ''}`} onClick={() => setActiveTab('purchases')}>Direct Expenses</button>
          <button className={`tab-btn ${activeTab === 'pettycash' ? 'active' : ''}`} onClick={() => setActiveTab('pettycash')}>Petty Cash</button>
          <button className={`tab-btn ${activeTab === 'materials' ? 'active' : ''}`} onClick={() => setActiveTab('materials')}>Materials List</button>
          <button className={`tab-btn ${activeTab === 'execution' ? 'active' : ''}`} onClick={() => setActiveTab('execution')}>Site Execution</button>
          <button className={`tab-btn ${activeTab === 'closure' ? 'active' : ''}`} onClick={() => setActiveTab('closure')}>Site Closure</button>
          <button className={`tab-btn ${activeTab === 'schedule' ? 'active' : ''}`} onClick={() => setActiveTab('schedule')}>Schedule</button>
        </div>
        <div className="tabs-scroll-indicator">
          <span> Scroll tabs </span>
        </div>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="kpi-grid-6">
            <Card className="kpi-compact-card">
              <div className="text-muted" style={{ fontSize: '12px' }}>Current Status</div>
              <div style={{ marginTop: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <Badge variant={project.status}>{project.status.replace('_', ' ').toUpperCase()}</Badge>
              </div>
              <div style={{ fontSize: '11px', color: timelineInfo.color, fontWeight: timelineInfo.isHighlighted ? 600 : 400, marginTop: '6px' }}>
                {timelineInfo.shortText}
              </div>
            </Card>

            <Card className="kpi-compact-card">
              <div className="text-muted" style={{ fontSize: '12px' }}>Total Project Expenses</div>
              <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: 'var(--color-brand)' }}>
                ₹{(financials?.grandTotalExpense || 0).toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                Purchases + Petty Cash
              </div>
            </Card>

            <Card className="kpi-compact-card">
              <div className="text-muted" style={{ fontSize: '12px' }}>Petty Cash Left</div>
              <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: (financials?.pettyCashBalance || 0) >= 0 ? '#059669' : '#DC2626' }}>
                ₹{(financials?.pettyCashBalance || 0).toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                Current balance in hand
              </div>
            </Card>

            <Card className="kpi-compact-card">
              <div className="text-muted" style={{ fontSize: '12px' }}>Wages Paid</div>
              <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#2563EB' }}>
                ₹{(financials?.totalWagesPaid || 0).toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '11px', color: (financials?.totalWagesPending || 0) > 0 ? '#DC2626' : '#059669', marginTop: '2px' }}>
                {(financials?.totalWagesPending || 0) > 0 ? `₹${(financials?.totalWagesPending || 0).toLocaleString('en-IN')} pending` : 'All wages cleared'}
              </div>
            </Card>

            <Card className="kpi-compact-card">
              <div className="text-muted" style={{ fontSize: '12px' }}>Total Direct Expenses</div>
              <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#1D4ED8' }}>
                ₹{(financials?.companyPurchasesTotal || 0).toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                Office / Direct vendor
              </div>
            </Card>

            <Card className="kpi-compact-card">
              <div className="text-muted" style={{ fontSize: '12px' }}>Petty Cash Spent</div>
              <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#D97706' }}>
                ₹{(financials?.pettyCashExpenses || 0).toLocaleString('en-IN')}
              </div>
              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                From ₹{(financials?.pettyCashCredits || 0).toLocaleString('en-IN')} total received
              </div>
            </Card>
          </div>

          <Card>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
              <h3>Project Details</h3>
              {!isSiteSupervisor() && (
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleOpenEditProject}
                  >
                    <Edit3 size={14} /> Edit Project Details
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={handleExportSeedData}
                    disabled={isExportingSeedData}
                    style={{
                      color: '#0284C7',
                      borderColor: '#BAE6FD',
                      backgroundColor: '#F0F9FF',
                      opacity: isExportingSeedData ? 0.7 : 1
                    }}
                    title="Export project data as a seed Excel file to seed another project"
                  >
                    {isExportingSeedData ? <RefreshCw size={14} className="spin-icon" /> : <FileSpreadsheet size={14} />}
                    <span>{isExportingSeedData ? 'Exporting Seed...' : 'Export Seed Data'}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setActiveTab('location')}
                  >
                    <MapPin size={14} /> Location & Tracking
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setIsGeoSettingsModalOpen(true)}
                    style={{
                      color: project.geoAttendance?.enabled === false ? '#DC2626' : 'var(--color-brand)',
                      borderColor: project.geoAttendance?.enabled === false ? '#FECACA' : '#CBD5E1',
                      backgroundColor: project.geoAttendance?.enabled === false ? '#FEF2F2' : '#FFFFFF',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px'
                    }}
                    title="Configure supervisor geo-attendance settings"
                  >
                    <Settings size={14} />
                    <span>Geo Attendance</span>
                  </button>
                </div>
              )}
            </div>
            <div className="responsive-grid-2col" style={{ marginTop: '14px', fontSize: '14px' }}>
              <div><strong>Start Date:</strong> {project.startDate ? dayjs(project.startDate).format('DD MMM YYYY') : 'N/A'}</div>
              <div><strong>End Date:</strong> {project.endDate ? dayjs(project.endDate).format('DD MMM YYYY') : 'N/A'}</div>
              <div><strong>Duration:</strong> {project.durationDays ? `${project.durationDays} days` : 'N/A'}</div>
              <div>
                <strong>Days Remaining:</strong>{' '}
                <span style={{ color: timelineInfo.isHighlighted ? timelineInfo.color : 'inherit', fontWeight: timelineInfo.isHighlighted ? 600 : 400 }}>
                  {timelineInfo.detailValue}
                </span>
              </div>
              <div>
                <strong>Site Supervisor(s):</strong>{' '}
                {project.assignedSupervisors?.length > 0
                  ? project.assignedSupervisors.map(s => s.name).join(', ')
                  : (project.assignedSupervisor?.name || 'Unassigned')}
              </div>
              <ProjectLocationSection
                project={project}
                onProjectUpdated={loadProjectData}
              />
            </div>
          </Card>
        </div>
      )}

      {/* TAB: LOCATION & TRACKING (Admin & Project Manager Only) */}
      {!isSiteSupervisor() && activeTab === 'location' && (
        <LocationTrackingTab
          projectId={projectId}
          project={project}
          onProjectUpdated={loadProjectData}
        />
      )}

      {/* TAB 2: ATTENDANCE */}
      {activeTab === 'attendance' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Subtab Toggle & Date Bar */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                className={`btn ${attendanceSubTab === 'daily' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setAttendanceSubTab('daily')}
              >
                Daily Attendance
              </button>
              <button
                className={`btn ${attendanceSubTab === 'labour' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setAttendanceSubTab('labour')}
              >
                Attendance & Payment Summary
              </button>
            </div>

            {/* Attendance Date Control */}
            {attendanceSubTab === 'daily' && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <input
                  type="date"
                  className="input"
                  style={{ width: '150px' }}
                  value={attendanceDate}
                  onChange={(e) => setAttendanceDate(e.target.value)}
                />
                {attendanceDate !== dayjs().format('YYYY-MM-DD') && (
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => setAttendanceDate(dayjs().format('YYYY-MM-DD'))}
                  >
                    Jump to Today
                  </button>
                )}
                {attendanceDate === dayjs().format('YYYY-MM-DD') ? (
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#059669', padding: '5px 10px', backgroundColor: '#ECFDF5', borderRadius: '4px', border: '1px solid #A7F3D0' }}>
                    🟢 Today ({dayjs().format('DD MMM YYYY')})
                  </span>
                ) : (
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#D97706', padding: '5px 10px', backgroundColor: '#FFFBEB', borderRadius: '4px', border: '1px solid #FCD34D' }}>
                    📅 {dayjs(attendanceDate).format('DD MMM YYYY')}
                  </span>
                )}
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => openExportModal('attendance', 'Attendance & Wages Report')}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Download size={14} /> Export Report
                </button>
              </div>
            )}
          </div>

          {/* Audit Attribution Banner */}
          {attendanceData && (attendanceData.recordedBy || attendanceData.updatedBy) && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap',
              padding: '10px 14px', background: '#F8FAFC', borderRadius: '8px',
              border: '1px solid #E2E8F0', fontSize: '12px', color: '#475569'
            }}>
              {attendanceData.recordedBy && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <User size={13} color="#64748B" />
                  <span>
                    <strong>Marked by:</strong> {attendanceData.recordedBy.name} ({attendanceData.recordedBy.role?.replace('_', ' ') || 'Supervisor'})
                    {attendanceData.createdAt && <span style={{ color: '#64748B', marginLeft: '4px' }}>at {dayjs(attendanceData.createdAt).format('DD MMM YYYY, hh:mm A')}</span>}
                  </span>
                </div>
              )}
              {attendanceData.updatedBy && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Clock size={13} color="#64748B" />
                  <span>
                    <strong>Last modified by:</strong> {attendanceData.updatedBy.name} ({attendanceData.updatedBy.role?.replace('_', ' ') || 'Supervisor'})
                    {attendanceData.lastModifiedAt && <span style={{ color: '#64748B', marginLeft: '4px' }}>at {dayjs(attendanceData.lastModifiedAt).format('DD MMM YYYY, hh:mm A')}</span>}
                  </span>
                </div>
              )}
            </div>
          )}

          {/* SUBTAB 1: DAILY ATTENDANCE */}
          {attendanceSubTab === 'daily' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Past-Date Attendance Edit Approval Banner */}
              <EditAccessBanner
                projectId={projectId}
                projectStatus={project?.status}
                module="attendance"
                targetDate={attendanceDate}
                onSelectDate={(d) => setAttendanceDate(d)}
                onAccessChange={setAttendanceEditAccess}
                onApprovedOrUpdated={loadAttendance}
              />

              {/* Daily Attendance Summary Cards */}
              <div className="kpi-grid-4">
                <Card className="kpi-compact-card">
                  <div className="text-muted">Workers Present</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: 'var(--color-brand)' }}>
                    {dailyAttendanceSummary.presentCount} Workers
                  </div>
                </Card>
                <Card className="kpi-compact-card">
                  <div className="text-muted">Total Day Wages</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px' }}>
                    ₹{dailyAttendanceSummary.totalWages.toLocaleString('en-IN')}
                  </div>
                </Card>
                <Card className="kpi-compact-card">
                  <div className="text-muted">Amount Paid Today</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#059669' }}>
                    ₹{dailyAttendanceSummary.totalPaid.toLocaleString('en-IN')}
                  </div>
                </Card>
                <Card className="kpi-compact-card">
                  <div className="text-muted">
                    {dailyAttendanceSummary.extra > 0 ? 'Extra' : 'Balance Due'}
                  </div>
                  <div className="kpi-val" style={{
                    fontSize: '20px',
                    fontWeight: 700,
                    marginTop: '4px',
                    color: dailyAttendanceSummary.extra > 0 ? '#059669' : dailyAttendanceSummary.balanceDue > 0 ? '#DC2626' : '#059669'
                  }}>
                    {dailyAttendanceSummary.extra > 0
                      ? `₹${dailyAttendanceSummary.extra.toLocaleString('en-IN')}`
                      : dailyAttendanceSummary.balanceDue > 0
                        ? `₹${dailyAttendanceSummary.balanceDue.toLocaleString('en-IN')}`
                        : '₹0'}
                  </div>
                </Card>
              </div>

              <Card>
                {/* Search Bar & Action Buttons */}
                {!isAttendanceReadOnly && (
                <div className="mobile-flex-wrap" style={{ alignItems: 'flex-start', marginBottom: '16px' }}>
                  {/* Worker Search Bar with Autocomplete Dropdown */}
                  <div style={{ position: 'relative', flex: 1, minWidth: '240px', width: '100%', maxWidth: '520px' }}>
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        className="input"
                        style={{ paddingLeft: '36px', paddingRight: workerSearchQuery ? '36px' : '12px' }}
                        placeholder="Search worker by name, skill or phone..."
                        value={workerSearchQuery}
                        onChange={(e) => setWorkerSearchQuery(e.target.value)}
                      />
                      <Search size={16} color="#94A3B8" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
                      {workerSearchQuery && (
                        <button
                          type="button"
                          onClick={() => setWorkerSearchQuery('')}
                          style={{ position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', cursor: 'pointer', color: '#94A3B8' }}
                        >
                          <X size={16} />
                        </button>
                      )}
                    </div>

                    {/* Search Results Dropdown Overlay */}
                    {workerSearchQuery.trim() && (
                      <div style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        right: 0,
                        backgroundColor: '#FFFFFF',
                        border: '1px solid var(--color-border)',
                        borderRadius: 'var(--radius-md)',
                        boxShadow: 'var(--shadow-lg)',
                        zIndex: 100,
                        maxHeight: '340px',
                        overflowY: 'auto'
                      }}>
                        <div style={{ padding: '8px 12px', backgroundColor: '#F8FAFC', borderBottom: '1px solid var(--color-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '11px', fontWeight: 600, color: 'var(--color-text-secondary)', textTransform: 'uppercase' }}>
                          <span>Worker Master Results</span>
                          {isSearchingWorker && <LoadingSpinner size="sm" inline text="Searching..." />}
                        </div>

                        {/* Combined and deduplicated list */}
                        {(() => {
                          const combined = [...globalWorkerResults];
                          workersList.forEach(w => {
                            if (!combined.some(c => c._id === w._id)) combined.push(w);
                          });
                          const queryLower = workerSearchQuery.toLowerCase();
                          const matches = combined.filter(w =>
                            w.name?.toLowerCase().includes(queryLower) ||
                            w.skill?.toLowerCase().includes(queryLower) ||
                            w.phone?.includes(queryLower)
                          );

                          if (matches.length === 0 && !isSearchingWorker) {
                            return (
                              <div style={{ padding: '16px', textAlign: 'center' }}>
                                <p style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '10px' }}>
                                  No worker found matching "<strong>{workerSearchQuery}</strong>"
                                </p>
                                <Button
                                  size="sm"
                                  variant="primary"
                                  onClick={() => {
                                    setNewWorkerForm({ ...newWorkerForm, name: workerSearchQuery });
                                    setIsWorkerModalOpen(true);
                                  }}
                                >
                                  + Create Worker "{workerSearchQuery}"
                                </Button>
                              </div>
                            );
                          }

                          return (
                            <div>
                              {matches.map(w => {
                                const isAlreadyAdded = attendanceData.entries.some(e => (e.worker?._id || e.worker) === w._id);
                                return (
                                  <div
                                    key={w._id}
                                    style={{
                                      padding: '10px 14px',
                                      borderBottom: '1px solid #F1F5F9',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: '10px',
                                      backgroundColor: isAlreadyAdded ? '#F8FAFC' : '#FFFFFF'
                                    }}
                                  >
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                      <div style={{
                                        width: '32px',
                                        height: '32px',
                                        borderRadius: '50%',
                                        backgroundColor: '#EFF6FF',
                                        color: 'var(--color-brand)',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        fontWeight: 700,
                                        fontSize: '13px'
                                      }}>
                                        {w.name?.charAt(0).toUpperCase()}
                                      </div>
                                      <div>
                                        <div style={{ fontWeight: 600, fontSize: '13px', color: 'var(--color-text-primary)' }}>
                                          {w.name}
                                        </div>
                                        <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)', display: 'flex', gap: '8px', alignItems: 'center' }}>
                                          <span>{w.skill || 'General'}</span>
                                          <span>•</span>
                                          <span style={{ fontWeight: 600, color: '#059669' }}>
                                            {w.dailyRate > 0 ? `₹${w.dailyRate}/day` : (w.workerType === 'contractor' || w.workerType === 'contract') ? 'Contractor' : w.workerType === 'permanent' ? 'Permanent' : '—'}
                                          </span>
                                          {w.phone && (
                                            <>
                                              <span>•</span>
                                              <span>{w.phone}</span>
                                            </>
                                          )}
                                        </div>
                                      </div>
                                    </div>

                                    <div>
                                      {isAlreadyAdded ? (
                                        <span style={{ fontSize: '11px', fontWeight: 600, color: '#059669', backgroundColor: '#ECFDF5', padding: '3px 8px', borderRadius: '4px' }}>
                                          ✓ Added
                                        </span>
                                      ) : (
                                        <Button
                                          size="sm"
                                          variant="secondary"
                                          onClick={() => handleAddWorkerToToday(w)}
                                        >
                                          + Add
                                        </Button>
                                      )}
                                    </div>
                                  </div>
                                );
                              })}

                              <div style={{ padding: '10px 14px', backgroundColor: '#F8FAFC', textAlign: 'center', borderTop: '1px solid #F1F5F9' }}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setNewWorkerForm({ ...newWorkerForm, name: workerSearchQuery });
                                    setIsWorkerModalOpen(true);
                                  }}
                                  style={{ background: 'transparent', border: 'none', color: 'var(--color-brand)', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
                                >
                                  + Not finding who you need? Create new worker
                                </button>
                              </div>
                            </div>
                          );
                        })()}
                      </div>
                    )}
                  </div>

                  {/* Actions: Create Worker Modal & Save Record */}
                  <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setNewWorkerForm({ name: '', phone: '', skill: 'General', dailyRate: 800, workerType: 'daily_wage', vendorName: '' });
                        setIsWorkerModalOpen(true);
                      }}
                    >
                      + New Worker
                    </Button>
                    <Button
                      size="sm"
                      variant="primary"
                      isLoading={isSavingAttendance}
                      loadingText="Saving Record..."
                      onClick={handleSaveAttendance}
                    >
                      {attendanceDate === todayDateStr
                        ? "Save Today's Record"
                        : `Save Record (${dayjs(attendanceDate).format('DD MMM YYYY')})`}
                    </Button>
                  </div>
                </div>
                )}

                {/* Attendance Table */}
                {isAttendanceLoading ? (
                  <LoadingSpinner text="Fetching attendance entries..." style={{ padding: '30px' }} />
                ) : (
                  <>
                    {/* Desktop Table View */}
                    <div className="desktop-only-table">
                      <div className="table-scroll-hint"> Swipe horizontally to view all attendance fields </div>
                      <div className="table-container">
                        <table>
                          <thead>
                            <tr>
                              <th>Worker Details</th>
                              <th>Daily Rate</th>
                              <th>Time In</th>
                              <th>Time Out</th>
                              <th>Duty Type</th>
                              <th>Amount Paid Today (₹)</th>
                              <th>Remarks</th>
                              <th>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {attendanceData.entries.length === 0 ? (
                              <tr>
                                <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: '#94A3B8' }}>
                                  <Users size={32} style={{ marginBottom: '8px', color: '#CBD5E1' }} />
                                  <p>No workers added to attendance for this date yet.</p>
                                  <p className="text-muted text-xs" style={{ marginTop: '4px' }}>Use the search bar above to search and add workers.</p>
                                </td>
                              </tr>
                            ) : (
                              attendanceData.entries.map((entry, idx) => {
                                const worker = entry.worker || {};
                                return (
                                  <tr key={idx}>
                                    <td>
                                      <div>
                                        <strong>{worker.name || 'Worker'}</strong>
                                        <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>
                                          {worker.skill || 'General'} {worker.phone ? `• ${worker.phone}` : ''}
                                        </div>
                                      </div>
                                    </td>
                                    <td>
                                      <span style={{ fontWeight: 600 }}>
                                        {worker.dailyRate > 0 ? `₹${worker.dailyRate}` : (worker.workerType === 'contractor' || worker.workerType === 'contract') ? 'Contractor' : worker.workerType === 'permanent' ? 'Permanent' : '—'}
                                      </span>
                                    </td>
                                    <td>
                                      <input
                                        className="input"
                                        style={{ width: '90px', padding: '6px' }}
                                        value={entry.timeIn || '09:00'}
                                        disabled={isAttendanceReadOnly}
                                        onChange={(e) => {
                                          const newEntries = [...attendanceData.entries];
                                          newEntries[idx].timeIn = e.target.value;
                                          setAttendanceData({ ...attendanceData, entries: newEntries });
                                        }}
                                      />
                                    </td>
                                    <td>
                                      <input
                                        className="input"
                                        style={{ width: '90px', padding: '6px' }}
                                        value={entry.timeOut || '18:00'}
                                        disabled={isAttendanceReadOnly}
                                        onChange={(e) => {
                                          const newEntries = [...attendanceData.entries];
                                          newEntries[idx].timeOut = e.target.value;
                                          setAttendanceData({ ...attendanceData, entries: newEntries });
                                        }}
                                      />
                                    </td>
                                    <td>
                                      <select
                                        className="input"
                                        style={{ width: '120px', padding: '6px' }}
                                        value={entry.dutyType || 'full_day'}
                                        disabled={isAttendanceReadOnly}
                                        onChange={(e) => {
                                          const newEntries = [...attendanceData.entries];
                                          newEntries[idx].dutyType = e.target.value;
                                          setAttendanceData({ ...attendanceData, entries: newEntries });
                                        }}
                                      >
                                        <option value="full_day">Full Day (1.0x)</option>
                                        <option value="half_day">Half Day (0.5x)</option>
                                        <option value="overtime">Overtime (1.5x)</option>
                                        <option value="custom_hours">Custom Hours</option>
                                      </select>
                                    </td>
                                    <td>
                                      <input
                                        type="number"
                                        min="0"
                                        className="input"
                                        style={{ width: '110px', padding: '6px', fontWeight: 600, color: '#059669' }}
                                        value={entry.amountPaid ?? ''}
                                        placeholder="0"
                                        disabled={isAttendanceReadOnly}
                                        onChange={(e) => {
                                          const newEntries = [...attendanceData.entries];
                                          newEntries[idx].amountPaid = e.target.value;
                                          setAttendanceData({ ...attendanceData, entries: newEntries });
                                        }}
                                      />
                                    </td>
                                    <td>
                                      <input
                                        className="input"
                                        style={{ minWidth: '130px', padding: '6px' }}
                                        value={entry.remarks || ''}
                                        placeholder="e.g. Electrical work"
                                        disabled={isAttendanceReadOnly}
                                        onChange={(e) => {
                                          const newEntries = [...attendanceData.entries];
                                          newEntries[idx].remarks = e.target.value;
                                          setAttendanceData({ ...attendanceData, entries: newEntries });
                                        }}
                                      />
                                    </td>
                                    <td>
                                      {!isAttendanceReadOnly ? (
                                        <button
                                          className="btn btn-sm btn-danger"
                                          onClick={() => {
                                            const newEntries = attendanceData.entries.filter((_, i) => i !== idx);
                                            setAttendanceData({ ...attendanceData, entries: newEntries });
                                          }}
                                        >
                                          Remove
                                        </button>
                                      ) : (
                                        <span style={{ fontSize: '11px', color: '#94A3B8' }}>Locked</span>
                                      )}
                                    </td>
                                  </tr>
                                );
                              })
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Mobile Card List (No Horizontal Scroll) */}
                    <div className="mobile-only-card-list" style={{ marginTop: '12px' }}>
                      {attendanceData.entries.length === 0 ? (
                        <div style={{ textAlign: 'center', padding: '36px 16px', color: '#94A3B8' }}>
                          <Users size={32} style={{ marginBottom: '8px', color: '#CBD5E1' }} />
                          <p>No workers added to attendance for this date yet.</p>
                          <p className="text-muted text-xs" style={{ marginTop: '4px' }}>Use the search bar above to search and add workers.</p>
                        </div>
                      ) : (
                        attendanceData.entries.map((entry, idx) => {
                          const worker = entry.worker || {};
                          return (
                            <div key={idx} className="mobile-data-card" style={{ padding: '14px' }}>
                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px' }}>
                                <div>
                                  <div style={{ fontWeight: 700, fontSize: '15px', color: '#1E293B' }}>{worker.name || 'Worker'}</div>
                                  <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                                    {worker.skill || 'General'} {worker.phone ? `• ${worker.phone}` : ''}
                                  </div>
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                  <span className="badge" style={{ backgroundColor: '#EEF2FF', color: '#4338CA', fontWeight: 700, fontSize: '12px' }}>
                                    {worker.dailyRate > 0 ? `₹${worker.dailyRate}/day` : (worker.workerType === 'contractor' || worker.workerType === 'contract') ? 'Contractor' : worker.workerType === 'permanent' ? 'Permanent' : '—'}
                                  </span>
                                  {!isAttendanceReadOnly && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const newEntries = attendanceData.entries.filter((_, i) => i !== idx);
                                        setAttendanceData({ ...attendanceData, entries: newEntries });
                                      }}
                                      style={{
                                        background: '#FEE2E2',
                                        border: 'none',
                                        borderRadius: '6px',
                                        color: '#DC2626',
                                        fontWeight: 700,
                                        padding: '4px 8px',
                                        cursor: 'pointer',
                                        fontSize: '11px'
                                      }}
                                    >
                                      Remove
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '10px' }}>
                                <div>
                                  <label style={{ fontSize: '11px', color: '#64748B', display: 'block', marginBottom: '3px' }}>Time In</label>
                                  <input
                                    className="input"
                                    style={{ width: '100%', padding: '6px 8px', fontSize: '12px' }}
                                    value={entry.timeIn || '09:00'}
                                    disabled={isAttendanceReadOnly}
                                    onChange={(e) => {
                                      const newEntries = [...attendanceData.entries];
                                      newEntries[idx].timeIn = e.target.value;
                                      setAttendanceData({ ...attendanceData, entries: newEntries });
                                    }}
                                  />
                                </div>
                                <div>
                                  <label style={{ fontSize: '11px', color: '#64748B', display: 'block', marginBottom: '3px' }}>Time Out</label>
                                  <input
                                    className="input"
                                    style={{ width: '100%', padding: '6px 8px', fontSize: '12px' }}
                                    value={entry.timeOut || '18:00'}
                                    disabled={isAttendanceReadOnly}
                                    onChange={(e) => {
                                      const newEntries = [...attendanceData.entries];
                                      newEntries[idx].timeOut = e.target.value;
                                      setAttendanceData({ ...attendanceData, entries: newEntries });
                                    }}
                                  />
                                </div>
                              </div>

                              <div style={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr', gap: '8px', marginBottom: '10px' }}>
                                <div>
                                  <label style={{ fontSize: '11px', color: '#64748B', display: 'block', marginBottom: '3px' }}>Duty Type</label>
                                  <select
                                    className="input"
                                    style={{ width: '100%', padding: '6px 8px', fontSize: '12px' }}
                                    value={entry.dutyType || 'full_day'}
                                    disabled={isAttendanceReadOnly}
                                    onChange={(e) => {
                                      const newEntries = [...attendanceData.entries];
                                      newEntries[idx].dutyType = e.target.value;
                                      setAttendanceData({ ...attendanceData, entries: newEntries });
                                    }}
                                  >
                                    <option value="full_day">Full Day (1.0x)</option>
                                    <option value="half_day">Half Day (0.5x)</option>
                                    <option value="overtime">Overtime (1.5x)</option>
                                    <option value="custom_hours">Custom Hours</option>
                                  </select>
                                </div>
                                <div>
                                  <label style={{ fontSize: '11px', color: '#64748B', display: 'block', marginBottom: '3px' }}>Paid Today (₹)</label>
                                  <input
                                    type="number"
                                    min="0"
                                    className="input"
                                    style={{ width: '100%', padding: '6px 8px', fontSize: '12px', fontWeight: 700, color: '#059669' }}
                                    value={entry.amountPaid ?? ''}
                                    placeholder="0"
                                    disabled={isAttendanceReadOnly}
                                    onChange={(e) => {
                                      const newEntries = [...attendanceData.entries];
                                      newEntries[idx].amountPaid = e.target.value;
                                      setAttendanceData({ ...attendanceData, entries: newEntries });
                                    }}
                                  />
                                </div>
                              </div>

                              <div>
                                <label style={{ fontSize: '11px', color: '#64748B', display: 'block', marginBottom: '3px' }}>Remarks</label>
                                <input
                                  className="input"
                                  style={{ width: '100%', padding: '6px 8px', fontSize: '12px' }}
                                  value={entry.remarks || ''}
                                  placeholder="e.g. Electrical work, site painting..."
                                  disabled={isAttendanceReadOnly}
                                  onChange={(e) => {
                                    const newEntries = [...attendanceData.entries];
                                    newEntries[idx].remarks = e.target.value;
                                    setAttendanceData({ ...attendanceData, entries: newEntries });
                                  }}
                                />
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </>
                )}
              </Card>
            </div>
          )}

          {/* SUBTAB 2: PAYMENT SUMMARY (FILTERABLE BY DATE & TOTAL OF ALL) */}
          {attendanceSubTab === 'labour' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              {/* Filter Controls Bar */}
              <Card style={{ padding: '14px 18px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-secondary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <Filter size={15} /> Filter By Date:
                    </span>
                    <input
                      type="date"
                      className="input"
                      style={{ width: '150px' }}
                      value={paymentSummaryDate === 'all' ? '' : paymentSummaryDate}
                      onChange={(e) => setPaymentSummaryDate(e.target.value)}
                    />
                    <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        className={`btn btn-sm ${paymentSummaryDate === dayjs().format('YYYY-MM-DD') ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setPaymentSummaryDate(dayjs().format('YYYY-MM-DD'))}
                      >
                        Today
                      </button>
                      <button
                        className={`btn btn-sm ${paymentSummaryDate === dayjs().subtract(1, 'day').format('YYYY-MM-DD') ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setPaymentSummaryDate(dayjs().subtract(1, 'day').format('YYYY-MM-DD'))}
                      >
                        Yesterday
                      </button>
                      <button
                        className={`btn btn-sm ${paymentSummaryDate === 'all' ? 'btn-primary' : 'btn-secondary'}`}
                        onClick={() => setPaymentSummaryDate('all')}
                      >
                        All Time
                      </button>
                    </div>
                  </div>

                  <div style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>
                    Showing: <strong>{paymentSummaryDate === 'all' ? 'All Cumulative Records' : dayjs(paymentSummaryDate).format('DD MMMM YYYY')}</strong>
                  </div>
                </div>
              </Card>

              {/* KPI Summary Cards */}
              <div className="kpi-grid-5">
                <Card className="kpi-compact-card">
                  <div className="text-muted">Total Workers</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: 'var(--color-brand)' }}>
                    {labourSummaryTotals?.totalWorkers || labourSummary.length}
                  </div>
                </Card>
                <Card className="kpi-compact-card">
                  <div className="text-muted">Duty Days Worked</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px' }}>
                    {labourSummaryTotals?.totalDaysWorked ?? labourSummary.reduce((acc, curr) => acc + (curr.daysWorked || 0), 0)} days
                  </div>
                </Card>
                <Card className="kpi-compact-card">
                  <div className="text-muted">Total Wages / Earned</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px' }}>
                    ₹{(labourSummaryTotals?.totalEarned ?? labourSummary.reduce((acc, curr) => acc + (curr.totalEarned || 0), 0)).toLocaleString('en-IN')}
                  </div>
                </Card>
                <Card className="kpi-compact-card">
                  <div className="text-muted">Total Amount Paid</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#059669' }}>
                    ₹{(labourSummaryTotals?.totalPaid ?? labourSummary.reduce((acc, curr) => acc + (curr.totalPaid || 0), 0)).toLocaleString('en-IN')}
                  </div>
                </Card>
                <Card className="kpi-compact-card">
                  <div className="text-muted">Net Pending Balance</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: (labourSummaryTotals?.totalPending ?? 0) > 0 ? '#DC2626' : '#059669' }}>
                    ₹{(labourSummaryTotals?.totalPending ?? labourSummary.reduce((acc, curr) => acc + (curr.pendingAmount || 0), 0)).toLocaleString('en-IN')}
                  </div>
                </Card>
              </div>

              {/* Payment Summary Table */}
              <Card>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '14px' }}>
                  <h3>Labour Wage & Payment Summary</h3>
                  <Badge variant="active">{paymentSummaryDate === 'all' ? 'All Dates' : dayjs(paymentSummaryDate).format('DD MMM YYYY')}</Badge>
                </div>

                {/* Desktop Table View */}
                <div className="desktop-only-table">
                  <div className="table-scroll-hint"> Swipe horizontally to view all payment columns </div>
                  <div className="table-container">
                    <table>
                      <thead>
                        <tr>
                          <th>Worker Name</th>
                          <th>Skill & Type</th>
                          <th>Daily Rate</th>
                          <th>Days Worked</th>
                          <th>Total Earned (₹)</th>
                          <th>Amount Paid (₹)</th>
                          <th>Pending Balance (₹)</th>
                          <th>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {labourSummary.length === 0 ? (
                          <tr>
                            <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: '#94A3B8' }}>
                              <IndianRupee size={32} style={{ marginBottom: '8px', color: '#CBD5E1' }} />
                              <p>No labour payment or attendance records found for this date.</p>
                            </td>
                          </tr>
                        ) : (
                          <>
                            {labourSummary.map((item) => {
                              const isContractorNoWage = (item.workerType === 'contractor' || item.workerType === 'contract') && (!item.dailyRate || item.dailyRate === 0) && (!item.totalPaid || item.totalPaid === 0);
                              const isPaidFull = item.pendingAmount <= 0 && !isContractorNoWage;
                              const isPartial = item.totalPaid > 0 && item.pendingAmount > 0;
                              return (
                                <tr key={item.workerId || item._id}>
                                  <td>
                                    <strong>{item.name}</strong>
                                    {item.phone && <div style={{ fontSize: '11px', color: 'var(--color-text-secondary)' }}>{item.phone}</div>}
                                  </td>
                                  <td>
                                    <div>{item.skill || 'General'}</div>
                                    <span className="text-muted text-xs">{item.workerType?.replace('_', ' ') || 'daily wage'}</span>
                                  </td>
                                  <td>
                                    {item.dailyRate > 0 ? `₹${item.dailyRate}` : (item.workerType === 'contractor' || item.workerType === 'contract') ? 'Contractor' : item.workerType === 'permanent' ? 'Permanent' : '—'}
                                  </td>
                                  <td>{item.daysWorked} days</td>
                                  <td style={{ fontWeight: 600 }}>₹{item.totalEarned?.toLocaleString('en-IN')}</td>
                                  <td style={{ fontWeight: 600, color: '#059669' }}>₹{item.totalPaid?.toLocaleString('en-IN')}</td>
                                  <td style={{ fontWeight: 700, color: item.pendingAmount > 0 ? '#DC2626' : '#059669' }}>
                                    ₹{item.pendingAmount?.toLocaleString('en-IN')}
                                  </td>
                                  <td>
                                    {isContractorNoWage ? (
                                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#4338CA', backgroundColor: '#EEF2FF', padding: '3px 8px', borderRadius: '4px' }}>
                                        Attendance Recorded
                                      </span>
                                    ) : isPaidFull ? (
                                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#059669', backgroundColor: '#ECFDF5', padding: '3px 8px', borderRadius: '4px' }}>
                                        Paid
                                      </span>
                                    ) : isPartial ? (
                                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#D97706', backgroundColor: '#FFFBEB', padding: '3px 8px', borderRadius: '4px' }}>
                                        Partial
                                      </span>
                                    ) : (
                                      <span style={{ fontSize: '11px', fontWeight: 600, color: '#DC2626', backgroundColor: '#FEF2F2', padding: '3px 8px', borderRadius: '4px' }}>
                                        Pending
                                      </span>
                                    )}
                                  </td>
                                </tr>
                              );
                            })}

                            {/* TOTAL OF ALL FOOTER ROW */}
                            <tr style={{
                              backgroundColor: '#F1F5F9',
                              borderTop: '2px solid var(--color-border)',
                              borderBottom: '2px solid var(--color-border)',
                              fontWeight: 700
                            }}>
                              <td colSpan="3" style={{ fontSize: '14px', fontWeight: 700 }}>
                                TOTAL OF ALL ({labourSummaryTotals?.totalWorkers || labourSummary.length} Workers)
                              </td>
                              <td style={{ fontWeight: 700 }}>
                                {labourSummaryTotals?.totalDaysWorked ?? labourSummary.reduce((acc, curr) => acc + (curr.daysWorked || 0), 0)} days
                              </td>
                              <td style={{ fontWeight: 700, color: 'var(--color-brand)', fontSize: '15px' }}>
                                ₹{(labourSummaryTotals?.totalEarned ?? labourSummary.reduce((acc, curr) => acc + (curr.totalEarned || 0), 0)).toLocaleString('en-IN')}
                              </td>
                              <td style={{ fontWeight: 700, color: '#059669', fontSize: '15px' }}>
                                ₹{(labourSummaryTotals?.totalPaid ?? labourSummary.reduce((acc, curr) => acc + (curr.totalPaid || 0), 0)).toLocaleString('en-IN')}
                              </td>
                              <td style={{ fontWeight: 700, color: (labourSummaryTotals?.totalPending ?? 0) > 0 ? '#DC2626' : '#059669', fontSize: '15px' }}>
                                ₹{(labourSummaryTotals?.totalPending ?? labourSummary.reduce((acc, curr) => acc + (curr.pendingAmount || 0), 0)).toLocaleString('en-IN')}
                              </td>
                              <td>—</td>
                            </tr>
                          </>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Mobile Card List (No Horizontal Scroll) */}
                <div className="mobile-only-card-list" style={{ marginTop: '12px' }}>
                  {labourSummary.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '36px 16px', color: '#94A3B8' }}>
                      <IndianRupee size={32} style={{ marginBottom: '8px', color: '#CBD5E1' }} />
                      <p>No labour payment or attendance records found for this date.</p>
                    </div>
                  ) : (
                    <>
                      {labourSummary.map((item) => {
                        const isPaidFull = item.pendingAmount <= 0;
                        const isPartial = item.totalPaid > 0 && item.pendingAmount > 0;
                        return (
                          <div key={item.workerId || item._id} className="mobile-data-card" style={{ padding: '14px' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                              <div>
                                <div style={{ fontWeight: 700, fontSize: '15px', color: '#1E293B' }}>{item.name}</div>
                                <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>
                                  {item.skill || 'General'} • {item.workerType?.replace('_', ' ') || 'daily wage'}
                                </div>
                              </div>
                              {isPaidFull ? (
                                <span style={{ fontSize: '11px', fontWeight: 600, color: '#059669', backgroundColor: '#ECFDF5', padding: '3px 8px', borderRadius: '4px' }}>
                                  Paid
                                </span>
                              ) : isPartial ? (
                                <span style={{ fontSize: '11px', fontWeight: 600, color: '#D97706', backgroundColor: '#FFFBEB', padding: '3px 8px', borderRadius: '4px' }}>
                                  Partial
                                </span>
                              ) : (
                                <span style={{ fontSize: '11px', fontWeight: 600, color: '#DC2626', backgroundColor: '#FEF2F2', padding: '3px 8px', borderRadius: '4px' }}>
                                  Pending
                                </span>
                              )}
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', backgroundColor: '#F8FAFC', padding: '8px 10px', borderRadius: '8px', margin: '8px 0', fontSize: '12px' }}>
                              <div>
                                <span style={{ color: '#64748B', display: 'block', fontSize: '11px' }}>Daily Rate</span>
                                <strong style={{ color: '#1E293B' }}>₹{item.dailyRate || 0}</strong>
                              </div>
                              <div>
                                <span style={{ color: '#64748B', display: 'block', fontSize: '11px' }}>Worked</span>
                                <strong style={{ color: '#1E293B' }}>{item.daysWorked} days</strong>
                              </div>
                              <div>
                                <span style={{ color: '#64748B', display: 'block', fontSize: '11px' }}>Total Earned</span>
                                <strong style={{ color: 'var(--color-brand)' }}>₹{item.totalEarned?.toLocaleString('en-IN')}</strong>
                              </div>
                            </div>

                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px solid #F1F5F9' }}>
                              <div>
                                <span style={{ fontSize: '11px', color: '#64748B' }}>Paid: </span>
                                <strong style={{ fontSize: '13px', color: '#059669' }}>₹{item.totalPaid?.toLocaleString('en-IN')}</strong>
                              </div>
                              <div>
                                <span style={{ fontSize: '11px', color: '#64748B' }}>Pending: </span>
                                <strong style={{ fontSize: '14px', color: item.pendingAmount > 0 ? '#DC2626' : '#059669' }}>
                                  ₹{item.pendingAmount?.toLocaleString('en-IN')}
                                </strong>
                              </div>
                            </div>
                          </div>
                        );
                      })}

                      {/* Total Mobile Summary Card */}
                      <div style={{
                        backgroundColor: '#F1F5F9',
                        borderRadius: '12px',
                        padding: '14px',
                        border: '1px solid #E2E8F0',
                        marginTop: '8px'
                      }}>
                        <div style={{ fontWeight: 700, fontSize: '13px', color: '#1E293B', marginBottom: '8px' }}>
                          TOTAL SUMMARY ({labourSummaryTotals?.totalWorkers || labourSummary.length} Workers)
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', textAlign: 'center' }}>
                          <div>
                            <div style={{ fontSize: '11px', color: '#64748B' }}>Earned</div>
                            <div style={{ fontWeight: 700, fontSize: '14px', color: 'var(--color-brand)' }}>
                              ₹{(labourSummaryTotals?.totalEarned ?? labourSummary.reduce((acc, curr) => acc + (curr.totalEarned || 0), 0)).toLocaleString('en-IN')}
                            </div>
                          </div>
                          <div>
                            <div style={{ fontSize: '11px', color: '#64748B' }}>Paid</div>
                            <div style={{ fontWeight: 700, fontSize: '14px', color: '#059669' }}>
                              ₹{(labourSummaryTotals?.totalPaid ?? labourSummary.reduce((acc, curr) => acc + (curr.totalPaid || 0), 0)).toLocaleString('en-IN')}
                            </div>
                          </div>
                          <div>
                            <div style={{ fontSize: '11px', color: '#64748B' }}>Pending</div>
                            <div style={{ fontWeight: 700, fontSize: '14px', color: (labourSummaryTotals?.totalPending ?? 0) > 0 ? '#DC2626' : '#059669' }}>
                              ₹{(labourSummaryTotals?.totalPending ?? labourSummary.reduce((acc, curr) => acc + (curr.pendingAmount || 0), 0)).toLocaleString('en-IN')}
                            </div>
                          </div>
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: DIRECT PURCHASES */}
      {activeTab === 'purchases' && (
        isPurchasesLoading || !purchases ? <LoadingSpinner text="Loading direct purchases..." style={{ padding: '48px' }} /> : <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Direct Purchases KPI Breakdown */}
          {(() => {
            const totalDirectPurchases = purchases.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
            const materialPurchases = purchases.filter(p => p.isMaterialPurchase || (p.category && p.category.toLowerCase().includes('material')) || p.materialName).reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
            const otherPurchases = totalDirectPurchases - materialPurchases;
            const invoicesCount = purchases.length;

            return (
              <div className="kpi-grid-4">
                <Card className="kpi-compact-card">
                  <div className="text-muted" style={{ fontSize: '12px', fontWeight: 600 }}>Total Direct Expenses</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#1E293B' }}>
                    ₹{totalDirectPurchases.toLocaleString('en-IN')}
                  </div>
                </Card>

                <Card className="kpi-compact-card">
                  <div className="text-muted" style={{ fontSize: '12px', fontWeight: 600 }}>Material Purchases</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#4F46E5' }}>
                    ₹{materialPurchases.toLocaleString('en-IN')}
                  </div>
                </Card>

                <Card className="kpi-compact-card">
                  <div className="text-muted" style={{ fontSize: '12px', fontWeight: 600 }}>Tools, Equipment & Other</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#0284C7' }}>
                    ₹{otherPurchases.toLocaleString('en-IN')}
                  </div>
                </Card>

                <Card className="kpi-compact-card">
                  <div className="text-muted" style={{ fontSize: '12px', fontWeight: 600 }}>Recorded Invoices</div>
                  <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#059669' }}>
                    {invoicesCount} Invoices
                  </div>
                </Card>
              </div>
            );
          })()}

          {/* Petty Cash Independence Notice */}
          <div style={{
            backgroundColor: '#F0FDF4',
            border: '1px solid #BBF7D0',
            borderRadius: '8px',
            padding: '12px 16px',
            color: '#166534',
            fontSize: '13px',
            display: 'flex',
            alignItems: 'center',
            gap: '10px'
          }}>
            <ShieldCheck size={20} color="#16A34A" style={{ flexShrink: 0 }} />
            <div>
              <strong>Direct Company Purchases</strong> are processed and settled directly via corporate invoices.
              These purchases <strong>do not affect or deduct from the Site Supervisor's Petty Cash balance</strong>.
              Material purchases are automatically tracked in the <strong>Materials List</strong> with a <span style={{ fontWeight: 700, backgroundColor: '#E0E7FF', color: '#3730A3', padding: '2px 6px', borderRadius: '4px' }}>DIRECT EXPENSES</span> label.
            </div>
          </div>

          <Card>
            <div className="mobile-flex-wrap" style={{ marginBottom: '16px' }}>
              <div>
                <h3 style={{ margin: 0 }}>Direct Company Purchases Ledger</h3>
                <p className="text-muted" style={{ fontSize: '12px', margin: '2px 0 0 0' }}>
                  Direct invoice records, supplier bills, and materials added to site inventory.
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => openExportModal('purchases', 'Direct Company Purchases Report')}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Download size={14} /> Export Report
                </button>
                {(isSuperAdmin() || isAccounts()) && (
                  <Button icon={Plus} onClick={() => { if (workersList.length === 0) loadProjectWorkers(); setIsPurchaseModalOpen(true); }}>Add Direct Expense</Button>
                )}
              </div>
            </div>

            {/* Desktop Table View */}
            <div className="desktop-only-table">
              <div className="table-scroll-hint"> Swipe horizontally to view all purchase records </div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type / Category</th>
                      <th>Material Item / Description</th>
                      <th>Quantity & Rate</th>
                      <th>Total Amount (₹)</th>
                      <th>Invoice Proof</th>
                      <th>Recorded By</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchases.length === 0 ? (
                      <tr><td colSpan="7" style={{ textAlign: 'center', color: '#94A3B8', padding: '32px' }}>No direct purchases recorded.</td></tr>
                    ) : (
                      purchases.map(p => {
                        const isMat = p.isMaterialPurchase || (p.category && p.category.toLowerCase().includes('material')) || p.materialName;
                        const wName = p.workerName || p.linkedWorker?.name || '';
                        const wSkill = p.workerSkill || p.linkedWorker?.skill || '';
                        return (
                          <tr key={p._id}>
                            <td>{dayjs(p.date).format('DD-MM-YYYY')}</td>
                            <td>
                              <span
                                className="badge"
                                style={{
                                  backgroundColor: isMat ? '#EEF2FF' : '#F1F5F9',
                                  color: isMat ? '#4338CA' : '#334155',
                                  border: isMat ? '1px solid #C7D2FE' : '1px solid #E2E8F0',
                                  fontWeight: 600,
                                  fontSize: '11px'
                                }}
                              >
                                {p.category || (isMat ? 'Material' : 'Purchase')}
                              </span>
                              {wName && (
                                <div style={{ fontSize: '11px', color: '#0369A1', fontWeight: 600, marginTop: '4px' }}>
                                  {wName}{wSkill ? ` (${wSkill})` : ''}
                                </div>
                              )}
                            </td>
                            <td>
                              {p.materialName ? (
                                <div>
                                  <strong style={{ color: '#1E293B' }}>{p.materialName}</strong>
                                  {p.description && <div style={{ fontSize: '12px', color: '#64748B' }}>{p.description}</div>}
                                </div>
                              ) : (
                                <span>{p.description || '—'}</span>
                              )}
                            </td>
                            <td style={{ fontSize: '13px', color: '#475569' }}>
                              {p.materialQuantity ? (
                                <span>
                                  <strong>{p.materialQuantity} {p.materialUnit || 'Units'}</strong>
                                  {p.materialUnitCost && <span style={{ color: '#64748B', fontSize: '11px' }}> (@ ₹{p.materialUnitCost})</span>}
                                </span>
                              ) : (
                                '—'
                              )}
                            </td>
                            <td style={{ fontWeight: 700, color: '#0F172A', fontSize: '14px' }}>
                              ₹{Number(p.amount).toLocaleString('en-IN')}
                            </td>
                            <td>
                              {p.invoiceImage ? (
                                <a
                                  href={p.invoiceImage}
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '4px',
                                    color: 'var(--color-brand)',
                                    fontWeight: 600,
                                    fontSize: '12px'
                                  }}
                                >
                                  <FileText size={13} /> View Invoice
                                </a>
                              ) : (
                                <span style={{ color: '#94A3B8', fontSize: '12px' }}>No Proof</span>
                              )}
                            </td>
                            <td style={{ fontSize: '12px' }}>
                              <div style={{ fontWeight: 600, color: '#1E293B' }}>{p.addedBy?.name || 'Accounts/Admin'}</div>
                              <div style={{ fontSize: '11px', color: '#64748B' }}>
                                {p.addedBy?.role ? `${p.addedBy.role.replace('_', ' ')} • ` : ''}{dayjs(p.createdAt || p.date).format('DD MMM YYYY, hh:mm A')}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Card List (No Horizontal Scroll) */}
            <div className="mobile-only-card-list" style={{ marginTop: '12px' }}>
              {purchases.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94A3B8', padding: '32px 16px', fontSize: '13px' }}>
                  No direct purchases recorded.
                </div>
              ) : (
                purchases.map(p => {
                  const isMat = p.isMaterialPurchase || (p.category && p.category.toLowerCase().includes('material')) || p.materialName;
                  return (
                    <div key={p._id} className="mobile-data-card" style={{ padding: '14px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span
                          className="badge"
                          style={{
                            backgroundColor: isMat ? '#EEF2FF' : '#F1F5F9',
                            color: isMat ? '#4338CA' : '#334155',
                            border: isMat ? '1px solid #C7D2FE' : '1px solid #E2E8F0',
                            fontWeight: 700,
                            fontSize: '11px'
                          }}
                        >
                          {p.category || (isMat ? 'Material' : 'Purchase')}
                        </span>
                        <span style={{ fontSize: '11px', color: '#64748B' }}>
                          {dayjs(p.date).format('DD-MM-YYYY')}
                        </span>
                      </div>

                      <div style={{ marginBottom: '8px' }}>
                        <strong style={{ fontSize: '15px', color: '#1E293B' }}>
                          {p.materialName || p.description || 'Direct Purchase'}
                        </strong>
                        {p.materialName && p.description && (
                          <div style={{ fontSize: '12px', color: '#64748B', marginTop: '2px' }}>{p.description}</div>
                        )}
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', backgroundColor: '#F8FAFC', borderRadius: '8px', margin: '8px 0' }}>
                        <div>
                          <span style={{ fontSize: '11px', color: '#64748B', display: 'block' }}>Quantity & Rate</span>
                          <span style={{ fontSize: '13px', color: '#1E293B', fontWeight: 600 }}>
                            {p.materialQuantity ? `${p.materialQuantity} ${p.materialUnit || 'Units'}` : '—'}
                            {p.materialUnitCost && <span style={{ color: '#64748B', fontSize: '11px', fontWeight: 400 }}> (@ ₹{p.materialUnitCost})</span>}
                          </span>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span style={{ fontSize: '11px', color: '#64748B', display: 'block' }}>Total Paid</span>
                          <span style={{ fontSize: '16px', fontWeight: 800, color: '#0F172A' }}>
                            ₹{Number(p.amount).toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '6px', borderTop: '1px solid #F1F5F9' }}>
                        <div style={{ fontSize: '11px', color: '#64748B' }}>
                          By {p.addedBy?.name || 'Accounts/Admin'}
                        </div>
                        {p.invoiceImage ? (
                          <a
                            href={p.invoiceImage}
                            target="_blank"
                            rel="noreferrer"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              color: 'var(--color-brand)',
                              fontWeight: 600,
                              fontSize: '12px'
                            }}
                          >
                            <FileText size={13} /> View Invoice
                          </a>
                        ) : (
                          <span style={{ color: '#94A3B8', fontSize: '11px' }}>No Proof</span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 4: PETTY CASH */}
      {activeTab === 'pettycash' && (
        isPettyCashLoading || !pettyCash ? <LoadingSpinner text="Loading petty cash ledger..." style={{ padding: '48px' }} /> : <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          <div className="kpi-grid-3">
            <Card className="kpi-compact-card">
              <div className="text-muted">Total Credits</div>
              <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#059669' }}>+₹{(pettyCash?.totalCredits || 0).toLocaleString('en-IN')}</div>
            </Card>

            <Card className="kpi-compact-card">
              <div className="text-muted">Total Expenses</div>
              <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#DC2626' }}>−₹{(pettyCash?.totalExpenses || 0).toLocaleString('en-IN')}</div>
            </Card>

            <Card className="kpi-compact-card">
              <div className="text-muted">Current Balance</div>
              <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: 'var(--color-brand)' }}>₹{(pettyCash?.currentBalance || 0).toLocaleString('en-IN')}</div>
            </Card>
          </div>

          <Card>
            <div className="mobile-flex-wrap" style={{ marginBottom: '16px' }}>
              <h3>Petty Cash Transaction Ledger</h3>
              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => openExportModal('pettycash', 'Petty Cash Ledger Report')}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                >
                  <Download size={14} /> Export Report
                </button>
                {isSuperAdmin() && (
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => setIsSeedModalOpen(true)}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px', color: '#0284C7', borderColor: '#BAE6FD', backgroundColor: '#F0F9FF' }}
                    title="Seed historical transactions, workers, attendance and materials from Excel"
                  >
                    <FileSpreadsheet size={14} /> Seed Data
                  </button>
                )}
                {(isSuperAdmin() || isAccounts() || isSiteSupervisor()) && (
                  !(pettyCash?.hasOpeningBalance || pettyCash?.transactions?.some(t => t.type === 'opening_balance') || ledgerTransactions?.some(t => t.type === 'opening_balance')) ? (
                    <Button size="sm" variant="secondary" onClick={() => setIsOpeningModalOpen(true)}>Set Opening Balance</Button>
                  ) : (
                    <Button size="sm" variant="secondary" onClick={() => setIsDirectRefillModalOpen(true)}>Add Petty Cash</Button>
                  )
                )}
                {(() => {
                  const effectivePastDate = ledgerDate || (ledgerFilter === 'yesterday' ? dayjs().subtract(1, 'day').format('YYYY-MM-DD') : '');
                  const canAddForPastDate = Boolean(
                    effectivePastDate &&
                    effectivePastDate < todayDateStr &&
                    (!isSiteSupervisor() || pettyCashEditAccess.canSupervisorEditDate)
                  );
                  return (
                    <Button
                      size="sm"
                      variant="primary"
                      icon={Plus}
                      style={canAddForPastDate ? { backgroundColor: '#16A34A', borderColor: '#16A34A' } : undefined}
                      onClick={() => {
                        if (!materials) loadMaterials();
                        if (workersList.length === 0) loadProjectWorkers();
                        loadAvailablePettyCashBalances();
                        setExpenseForm(prev => ({ ...prev, sourceProjectId: projectId }));
                        setExpenseTargetDate(canAddForPastDate ? effectivePastDate : '');
                        setIsExpenseModalOpen(true);
                      }}
                    >
                      {canAddForPastDate ? `Add Expense (${dayjs(effectivePastDate).format('DD MMM')})` : 'Add Expense'}
                    </Button>
                  );
                })()}
                <select className="input" style={{ width: 'auto', padding: '6px 8px', fontSize: '12px' }} value={ledgerDate ? 'custom' : ledgerFilter} onChange={(e) => { const value = e.target.value; setLedgerDate(''); setLedgerFilter(value === 'custom' ? 'all' : value); setLedgerPage(1); }}>
                  <option value="all">All dates</option><option value="today">Today</option><option value="yesterday">Yesterday</option><option value="this_month">This month</option>
                </select>
                <input type="date" className="input" style={{ width: '145px', padding: '5px 8px' }} value={ledgerDate} onChange={(e) => { setLedgerDate(e.target.value); setLedgerPage(1); }} />
              </div>
            </div>

            {/* Past-Date Petty Cash Edit Approval Banner */}
            <div style={{ marginBottom: '14px' }}>
              <EditAccessBanner
                projectId={projectId}
                projectStatus={project?.status}
                module="petty_cash"
                targetDate={ledgerDate || (ledgerFilter === 'yesterday' ? dayjs().subtract(1, 'day').format('YYYY-MM-DD') : '')}
                onSelectDate={(d) => { setLedgerDate(d); setLedgerPage(1); }}
                onAccessChange={setPettyCashEditAccess}
                onApprovedOrUpdated={loadPettyCash}
              />
            </div>

            {/* Desktop Table View */}
            <div className="desktop-transaction-table">
              <div className="table-scroll-hint"> Swipe horizontally to view all transactions </div>
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Type</th>
                      <th>Category</th>
                      <th>Description</th>
                      <th>Amount (₹)</th>
                      <th>Receipt</th>
                      <th>Recorded By</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledgerTransactions.length === 0 ? (
                      <tr><td colSpan="8" style={{ textAlign: 'center', color: '#94A3B8' }}>No transactions recorded.</td></tr>
                    ) : (
                      ledgerTransactions.map((t, idx) => (
                        <tr key={idx}>
                          <td>
                            <div>{dayjs(t.date).format('DD-MM-YYYY')}</div>
                            <div style={{ fontSize: '11px', color: '#64748B' }}>{dayjs(t.createdAt || t.date).format('hh:mm A')}</div>
                          </td>
                          <td>
                            <Badge variant={(t.type === 'expense' || t.type === 'transfer_out') ? 'rejected' : 'approved'}>
                              {t.type === 'expense'
                                ? 'EXPENSE'
                                : t.type === 'cash_refill'
                                ? 'REFILL'
                                : t.type === 'transfer_out'
                                ? 'TRANSFER OUT'
                                : t.type === 'transfer_in'
                                ? 'TRANSFER IN'
                                : 'OPENING'}
                            </Badge>
                          </td>
                          <td>
                            {t.category === 'custom'
                              ? t.customCategoryName
                              : (t.category === 'tools_rental' || t.category === 'rental' ? 'Rental Paid' : (t.category || '—'))}
                            {t.sourceProjectName && t.type === 'expense' && (
                              <div style={{ fontSize: '11px', color: '#2563EB', fontWeight: 600, marginTop: '2px' }}>
                                Paid from: {t.sourceProjectName}
                              </div>
                            )}
                            {t.materialName && (t.isRentalPayment || t.category === 'tools_rental' || t.category === 'rental') && (
                              <div style={{ fontSize: '11px', color: '#6D28D9', fontWeight: 600, marginTop: '2px' }}>
                                🏷️ {t.materialName}
                              </div>
                            )}
                            {(t.workerName || t.linkedWorker?.name) && (
                              <div style={{ fontSize: '11px', color: '#0369A1', fontWeight: 600, marginTop: '2px' }}>
                                {t.workerName || t.linkedWorker?.name}
                                {(t.workerSkill || t.linkedWorker?.skill) ? ` (${t.workerSkill || t.linkedWorker?.skill})` : ''}
                              </div>
                            )}
                          </td>
                          <td>{t.description || '—'}</td>
                          <td style={{ fontWeight: 600, color: (t.type === 'expense' || t.type === 'transfer_out') ? '#DC2626' : '#059669' }}>
                            {(t.type === 'expense' || t.type === 'transfer_out') ? `−₹${t.amount.toLocaleString('en-IN')}` : `+₹${t.amount.toLocaleString('en-IN')}`}
                          </td>
                          <td>
                            {t.receiptImage ? (
                              <a href={t.receiptImage} target="_blank" rel="noreferrer" style={{ color: 'var(--color-brand)' }}>View Receipt</a>
                            ) : (t.isSeeded || t.seedSource === 'excel_seed' || !t.hasProof) ? (
                              <span style={{
                                backgroundColor: '#FEF3C7',
                                color: '#92400E',
                                fontSize: '11px',
                                padding: '3px 8px',
                                borderRadius: '6px',
                                fontWeight: 600,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px'
                              }}>
                                <FileSpreadsheet size={11} /> Seeded by Excel
                              </span>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, color: '#1E293B' }}>{t.addedBy?.name || 'System/Admin'}</div>
                            {t.addedBy?.role && (
                              <div style={{ fontSize: '11px', color: '#64748B' }}>{t.addedBy.role.replace('_', ' ')}</div>
                            )}
                          </td>
                          <td>
                            {canEditExpenseTx(t) ? (
                              <button
                                type="button"
                                className="btn btn-outline btn-sm"
                                style={{ padding: '4px 10px', fontSize: '12px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                                onClick={() => setEditingExpenseTx(t)}
                              >
                                <Edit3 size={12} /> Edit
                              </button>
                            ) : (
                              <span style={{ fontSize: '11px', color: '#94A3B8' }}>—</span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Card List View with Tap to Expand */}
            <div className="mobile-transaction-list">
              {ledgerTransactions.length === 0 ? (
                <div style={{ textAlign: 'center', color: '#94A3B8', padding: '24px 0', fontSize: '13px' }}>
                  No transactions recorded.
                </div>
              ) : (
                ledgerTransactions.map((t, idx) => (
                  <div
                    key={idx}
                    className="mobile-transaction-card"
                    onClick={() => setSelectedTransactionDetail(t)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '6px' }}>
                      <div>
                        <div style={{ fontWeight: 700, fontSize: '14px', color: '#1E293B', textTransform: 'capitalize' }}>
                          {t.category === 'custom'
                            ? t.customCategoryName
                            : (t.category === 'tools_rental' || t.category === 'rental' ? 'Rental Paid' : (t.category || 'General'))}
                          {t.materialName && (t.isRentalPayment || t.category === 'tools_rental' || t.category === 'rental') && (
                            <span style={{ fontSize: '11px', color: '#6D28D9', fontWeight: 600, marginLeft: '6px' }}>
                              • {t.materialName}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                          {dayjs(t.date).format('DD MMM YYYY')} • {dayjs(t.createdAt || t.date).format('hh:mm A')}
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{
                          fontWeight: 700,
                          fontSize: '15px',
                          color: (t.type === 'expense' || t.type === 'transfer_out') ? '#DC2626' : '#059669'
                        }}>
                          {(t.type === 'expense' || t.type === 'transfer_out') ? `−₹${t.amount.toLocaleString('en-IN')}` : `+₹${t.amount.toLocaleString('en-IN')}`}
                        </div>
                        <div style={{ marginTop: '3px' }}>
                          <Badge variant={(t.type === 'expense' || t.type === 'transfer_out') ? 'rejected' : 'approved'}>
                            {t.type === 'expense'
                              ? 'EXPENSE'
                              : t.type === 'cash_refill'
                              ? 'REFILL'
                              : t.type === 'transfer_out'
                              ? 'TRANSFER OUT'
                              : t.type === 'transfer_in'
                              ? 'TRANSFER IN'
                              : 'OPENING'}
                          </Badge>
                        </div>
                      </div>
                    </div>

                    {t.description && (
                      <div style={{
                        fontSize: '12px',
                        color: '#475569',
                        marginTop: '4px',
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis'
                      }}>
                        {t.description}
                      </div>
                    )}

                    <div style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '8px',
                      paddingTop: '6px',
                      borderTop: '1px dashed #E2E8F0',
                      fontSize: '11px',
                      color: '#64748B'
                    }}>
                      <span>By {t.addedBy?.name || 'System'}</span>
                      {(t.isSeeded || t.seedSource === 'excel_seed' || !t.hasProof) && (
                        <span style={{
                          backgroundColor: '#FEF3C7',
                          color: '#92400E',
                          fontSize: '10px',
                          padding: '2px 6px',
                          borderRadius: '4px',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '3px'
                        }}>
                          <FileSpreadsheet size={10} /> Seeded
                        </span>
                      )}
                      <span style={{ color: '#2563EB', fontWeight: 600 }}>Tap for details →</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Mobile Transaction Detail Pop-up Modal */}
            {selectedTransactionDetail && (
              <div
                className="modal-overlay"
                onClick={() => setSelectedTransactionDetail(null)}
                style={{
                  position: 'fixed',
                  inset: 0,
                  backgroundColor: 'rgba(15, 23, 42, 0.65)',
                  backdropFilter: 'blur(6px)',
                  zIndex: 9999,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '16px',
                }}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  style={{
                    backgroundColor: '#FFFFFF',
                    borderRadius: '24px',
                    boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.25)',
                    maxWidth: '420px',
                    width: '100%',
                    padding: '24px',
                    position: 'relative',
                    maxHeight: '90vh',
                    overflowY: 'auto',
                    animation: 'scaleUpCard 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
                  }}
                >
                  {/* Close button */}
                  <button
                    type="button"
                    onClick={() => setSelectedTransactionDetail(null)}
                    style={{
                      position: 'absolute',
                      top: '16px',
                      right: '16px',
                      background: '#F1F5F9',
                      border: 'none',
                      borderRadius: '50%',
                      width: '32px',
                      height: '32px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      color: '#64748B',
                    }}
                  >
                    <X size={18} />
                  </button>

                  {/* Header with Type Badge & Large Amount */}
                  <div style={{ textAlign: 'center', marginTop: '8px', marginBottom: '20px' }}>
                    <div style={{ marginBottom: '8px' }}>
                      <Badge variant={selectedTransactionDetail.type === 'expense' ? 'rejected' : 'approved'}>
                        {selectedTransactionDetail.type === 'expense' ? 'EXPENSE' : selectedTransactionDetail.type === 'cash_refill' ? 'REFILL' : 'OPENING'}
                      </Badge>
                    </div>
                    <div style={{
                      fontSize: '32px',
                      fontWeight: 800,
                      letterSpacing: '-0.5px',
                      color: selectedTransactionDetail.type === 'expense' ? '#DC2626' : '#059669',
                    }}>
                      {selectedTransactionDetail.type === 'expense'
                        ? `−₹${selectedTransactionDetail.amount.toLocaleString('en-IN')}`
                        : `+₹${selectedTransactionDetail.amount.toLocaleString('en-IN')}`}
                    </div>
                    <div style={{ fontSize: '13px', color: '#64748B', marginTop: '4px', textTransform: 'capitalize' }}>
                      {selectedTransactionDetail.category === 'custom'
                        ? selectedTransactionDetail.customCategoryName
                        : (selectedTransactionDetail.category || 'General')}
                    </div>
                  </div>

                  {/* Details List */}
                  <div style={{
                    backgroundColor: '#F8FAFC',
                    borderRadius: '16px',
                    padding: '16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '12px',
                    border: '1px solid #E2E8F0',
                    fontSize: '13px',
                  }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: '#64748B' }}>Date</span>
                      <span style={{ fontWeight: 600, color: '#1E293B' }}>
                        {dayjs(selectedTransactionDetail.date).format('DD MMM YYYY')}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: '#64748B' }}>Time</span>
                      <span style={{ fontWeight: 600, color: '#1E293B' }}>
                        {dayjs(selectedTransactionDetail.createdAt || selectedTransactionDetail.date).format('hh:mm A')}
                      </span>
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ color: '#64748B' }}>Recorded By</span>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontWeight: 600, color: '#1E293B', display: 'block' }}>
                          {selectedTransactionDetail.addedBy?.name || 'System/Admin'}
                        </span>
                        {selectedTransactionDetail.addedBy?.role && (
                          <span style={{ fontSize: '11px', color: '#64748B' }}>
                            {selectedTransactionDetail.addedBy.role.replace('_', ' ')}
                          </span>
                        )}
                      </div>
                    </div>
                    {selectedTransactionDetail.description && (
                      <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '10px' }}>
                        <span style={{ color: '#64748B', display: 'block', marginBottom: '4px', fontSize: '12px' }}>Description / Remarks</span>
                        <span style={{ color: '#1E293B', fontWeight: 500, lineHeight: 1.4, display: 'block' }}>
                          {selectedTransactionDetail.description}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Receipt Image / Invoice Preview or Seeded Notice */}
                  {selectedTransactionDetail.receiptImage ? (
                    <div style={{ marginTop: '16px' }}>
                      <div style={{ fontSize: '12px', fontWeight: 600, color: '#475569', marginBottom: '8px' }}>
                        Receipt Attachment
                      </div>
                      <a
                        href={selectedTransactionDetail.receiptImage}
                        target="_blank"
                        rel="noreferrer"
                        style={{
                          display: 'block',
                          borderRadius: '12px',
                          overflow: 'hidden',
                          border: '1px solid #CBD5E1',
                          backgroundColor: '#F1F5F9',
                          textAlign: 'center',
                        }}
                      >
                        <img
                          src={selectedTransactionDetail.receiptImage}
                          alt="Receipt"
                          style={{
                            width: '100%',
                            maxHeight: '180px',
                            objectFit: 'contain',
                            display: 'block',
                          }}
                        />
                        <div style={{ padding: '6px', fontSize: '11px', color: '#2563EB', fontWeight: 600, backgroundColor: '#EFF6FF' }}>
                          Tap to view full image ↗
                        </div>
                      </a>
                    </div>
                  ) : (selectedTransactionDetail.isSeeded || selectedTransactionDetail.seedSource === 'excel_seed' || !selectedTransactionDetail.hasProof) ? (
                    <div style={{
                      marginTop: '16px',
                      padding: '12px 14px',
                      backgroundColor: '#FFFBEB',
                      border: '1px solid #FDE68A',
                      borderRadius: '10px',
                      display: 'flex',
                      alignItems: 'flex-start',
                      gap: '10px'
                    }}>
                      <FileSpreadsheet size={18} color="#D97706" style={{ flexShrink: 0, marginTop: '2px' }} />
                      <div>
                        <div style={{ fontSize: '13px', fontWeight: 600, color: '#92400E' }}>
                          Seeded Historical Record (No Proof Attached)
                        </div>
                        <div style={{ fontSize: '12px', color: '#B45309', marginTop: '2px', lineHeight: 1.4 }}>
                          This transaction was imported via historical Excel seed data. Physical invoice or receipt was not attached.
                        </div>
                      </div>
                    </div>
                  ) : null}

                  {/* Edit Expense button (today until 11:59 PM, or approved past-date 24h window) */}
                  {canEditExpenseTx(selectedTransactionDetail) && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingExpenseTx(selectedTransactionDetail);
                        setSelectedTransactionDetail(null);
                      }}
                      className="btn btn-primary"
                      style={{
                        width: '100%',
                        marginTop: '16px',
                        height: '42px',
                        borderRadius: '12px',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '6px',
                      }}
                    >
                      <Edit3 size={15} /> Edit Expense
                    </button>
                  )}

                  {/* Done button */}
                  <button
                    type="button"
                    onClick={() => setSelectedTransactionDetail(null)}
                    className="btn btn-secondary"
                    style={{
                      width: '100%',
                      marginTop: canEditExpenseTx(selectedTransactionDetail) ? '10px' : '20px',
                      height: '42px',
                      borderRadius: '12px',
                      fontWeight: 600,
                    }}
                  >
                    Close
                  </button>
                </div>
              </div>
            )}

            {/* Pagination Controls for Petty Cash Ledger (Max 30 items per page) */}
            {ledgerPagination.totalPages > 1 && (
              <div className="pagination-bar" style={{ marginTop: '16px' }}>
                <span className="pagination-info">
                  Page <strong>{ledgerPagination.page}</strong> of <strong>{ledgerPagination.totalPages}</strong> ({ledgerPagination.total} transactions)
                </span>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    className="pagination-btn"
                    disabled={ledgerPage <= 1}
                    onClick={() => setLedgerPage(p => Math.max(1, p - 1))}
                  >
                    ← Prev
                  </button>
                  <button
                    type="button"
                    className="pagination-btn"
                    disabled={!ledgerPagination.hasMore}
                    onClick={() => setLedgerPage(p => p + 1)}
                  >
                    Next →
                  </button>
                </div>
              </div>
            )}
          </Card>

          {/* Cash Refill Requests List */}
          <Card>
            <h3>Cash Refill Requests</h3>

            {/* Desktop Table */}
            <div className="desktop-only-table">
              <div className="table-scroll-hint" style={{ marginTop: '10px' }}> Swipe horizontally to view refill requests </div>
              <div className="table-container" style={{ marginTop: '4px' }}>
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Requested By</th>
                      <th>Amount Requested (₹)</th>
                      <th>Reason</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {refillRequests.length === 0 ? (
                      <tr><td colSpan="6" style={{ textAlign: 'center', color: '#94A3B8' }}>No refill requests.</td></tr>
                    ) : (
                      refillRequests.map(r => (
                        <tr key={r._id}>
                          <td>{dayjs(r.createdAt).format('DD-MM-YYYY HH:mm')}</td>
                          <td>
                            <div style={{ fontWeight: 600 }}>{r.requestedBy?.name || 'Supervisor'}</div>
                            {r.requestedBy?.role && <div style={{ fontSize: '11px', color: '#64748B' }}>{r.requestedBy.role.replace('_', ' ')}</div>}
                            {r.approvedBy && (
                              <div style={{ fontSize: '11px', color: '#059669', marginTop: '2px' }}>
                                ✓ Approved by {r.approvedBy.name} {r.approvedAt ? `(${dayjs(r.approvedAt).format('DD-MM HH:mm')})` : ''}
                              </div>
                            )}
                          </td>
                          <td style={{ fontWeight: 600 }}>₹{r.requestedAmount.toLocaleString('en-IN')}</td>
                          <td>{r.reason || '—'}</td>
                          <td><Badge variant={r.status}>{r.status}</Badge></td>
                          <td>
                            {r.status === 'pending' && (isSuperAdmin() || isAccounts()) ? (
                              <Button size="sm" onClick={() => handleApproveRefill(r._id)} isLoading={approvingRefillId === r._id} loadingText="Approving...">Approve Refill</Button>
                            ) : '—'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile Card List (No Side-Scroll) */}
            <div className="mobile-only-card-list" style={{ marginTop: '12px' }}>
              {refillRequests.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '24px', color: '#94A3B8', fontSize: '13px' }}>
                  No refill requests.
                </div>
              ) : (
                refillRequests.map(r => (
                  <div key={r._id} className="mobile-data-card">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: '14px', color: '#1E293B' }}>{r.requestedBy?.name || 'Supervisor'}</div>
                        <div style={{ fontSize: '11px', color: '#64748B' }}>{dayjs(r.createdAt).format('DD-MM-YYYY HH:mm')}</div>
                      </div>
                      <Badge variant={r.status}>{r.status}</Badge>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 0', borderTop: '1px solid #F1F5F9', borderBottom: '1px solid #F1F5F9', margin: '8px 0' }}>
                      <span style={{ fontSize: '12px', color: '#64748B' }}>Amount Requested</span>
                      <span style={{ fontWeight: 700, fontSize: '14px', color: '#0F172A' }}>₹{r.requestedAmount.toLocaleString('en-IN')}</span>
                    </div>

                    {r.reason && (
                      <div style={{ fontSize: '12px', color: '#475569', marginBottom: '8px' }}>
                        <strong>Reason: </strong>{r.reason}
                      </div>
                    )}

                    {r.approvedBy && (
                      <div style={{ fontSize: '11px', color: '#059669', marginBottom: '8px' }}>
                        ✓ Approved by {r.approvedBy.name} {r.approvedAt ? `(${dayjs(r.approvedAt).format('DD-MM HH:mm')})` : ''}
                      </div>
                    )}

                    {r.status === 'pending' && (isSuperAdmin() || isAccounts()) && (
                      <div style={{ marginTop: '8px' }}>
                        <Button size="sm" style={{ width: '100%' }} onClick={() => handleApproveRefill(r._id)} isLoading={approvingRefillId === r._id} loadingText="Approving...">Approve Refill</Button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      )}

      {/* TAB 5: MATERIALS LIST */}
      {activeTab === 'materials' && (
        isMaterialsLoading || !materials ? <LoadingSpinner text="Loading material inventory..." style={{ padding: '48px' }} /> : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {/* Materials KPI Summary */}
            {(() => {
              const items = materials.items || [];
              let directPurchaseCount = 0;
              let directPurchaseVal = 0;
              let pettyCashCount = 0;
              let pettyCashVal = 0;
              let siteStockCount = 0;
              let siteStockVal = 0;

              items.forEach(m => {
                const txs = (m.transactions || []).filter(tx => tx.quantity > 0 || tx.type === 'receipt' || tx.type === 'purchase');
                if (txs.length > 0) {
                  txs.forEach(tx => {
                    const src = tx.source || (m.source === 'direct_purchase' || m.source === 'Direct Purchase' || m.isDirectPurchase || m.remarks?.toLowerCase().includes('direct') || m.remarks?.toLowerCase().includes('invoice') ? 'direct_purchase' : 'site_stock');
                    const val = Number(tx.totalValue) || (Number(tx.quantity) * (Number(tx.unitCost) || Number(m.unitCost) || 0));
                    if (src === 'direct_purchase') {
                      directPurchaseCount++;
                      directPurchaseVal += val;
                    } else if (src === 'petty_cash') {
                      pettyCashCount++;
                      pettyCashVal += val;
                    } else {
                      siteStockCount++;
                      siteStockVal += val;
                    }
                  });
                } else {
                  const isDirect = m.source === 'direct_purchase' || m.source === 'Direct Purchase' || m.isDirectPurchase || m.remarks?.toLowerCase().includes('direct') || m.remarks?.toLowerCase().includes('invoice');
                  const val = Number(m.balanceValue) || Number(m.totalValue) || 0;
                  if (isDirect) {
                    directPurchaseCount++;
                    directPurchaseVal += val;
                  } else {
                    siteStockCount++;
                    siteStockVal += val;
                  }
                }
              });

              return (
                <div className="kpi-grid-4">
                  <Card className="kpi-compact-card">
                    <div className="text-muted" style={{ fontSize: '12px', fontWeight: 600 }}>Total Inventory Value</div>
                    <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: 'var(--color-brand)' }}>
                      ₹{(materials.grandTotal || 0).toLocaleString('en-IN')}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                      {items.length} Total Inventory Items
                    </div>
                  </Card>

                  <Card className="kpi-compact-card">
                    <div className="text-muted" style={{ fontSize: '12px', fontWeight: 600 }}>Direct Expenses Stock</div>
                    <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#4338CA' }}>
                      ₹{directPurchaseVal.toLocaleString('en-IN')}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                      {directPurchaseCount} Direct Invoices (No Petty Cash)
                    </div>
                  </Card>

                  <Card className="kpi-compact-card">
                    <div className="text-muted" style={{ fontSize: '12px', fontWeight: 600 }}>Petty Cash Purchases</div>
                    <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#D97706' }}>
                      ₹{pettyCashVal.toLocaleString('en-IN')}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                      {pettyCashCount} Petty Cash Purchases
                    </div>
                  </Card>

                  <Card className="kpi-compact-card">
                    <div className="text-muted" style={{ fontSize: '12px', fontWeight: 600 }}>Site Stock Value</div>
                    <div className="kpi-val" style={{ fontSize: '20px', fontWeight: 700, marginTop: '4px', color: '#059669' }}>
                      ₹{siteStockVal.toLocaleString('en-IN')}
                    </div>
                    <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                      {siteStockCount} Site Stock Receipts
                    </div>
                  </Card>
                </div>
              );
            })()}

            {/* Direct Purchase Distinction Banner */}
            <div style={{
              backgroundColor: '#EFF6FF',
              border: '1px solid #BFDBFE',
              borderRadius: '8px',
              padding: '12px 16px',
              color: '#1E40AF',
              fontSize: '13px',
              display: 'flex',
              alignItems: 'center',
              gap: '10px'
            }}>
              <Layers size={20} color="#2563EB" style={{ flexShrink: 0 }} />
              <div>
                <strong>Material Inventory & Source Tracking:</strong> Items labeled <span style={{ fontWeight: 700, backgroundColor: '#E0E7FF', color: '#3730A3', padding: '2px 6px', borderRadius: '4px', fontSize: '11px' }}>DIRECT EXPENSES </span> are procured via direct company supplier invoices and <strong>do not affect or deduct from the site's petty cash ledger</strong>.
              </div>
            </div>

            <Card>
              <div className="mobile-flex-wrap" style={{ marginBottom: '16px' }}>
                <div>
                  <h3 style={{ margin: 0 }}>Site Material Inventory List</h3>
                  <p className="text-muted" style={{ fontSize: '12px', margin: '2px 0 0 0' }}>
                    Track all materials received, usage consumption, balance stock, and acquisition origin.
                  </p>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={() => openExportModal('materials', 'Site Materials Inventory Report')}
                    style={{ display: 'flex', alignItems: 'center', gap: '6px' }}
                  >
                    <Download size={14} /> Export Report
                  </button>
                  {isSiteSupervisor() ? (
                    <Button
                      icon={Plus}
                      onClick={() => {
                        setExpenseForm({
                          category: 'material',
                          customCategoryName: '',
                          description: '',
                          amount: '',
                          isMaterialPurchase: true,
                          selectedItemId: '',
                          isNewMaterial: false,
                          materialName: '',
                          materialUnit: 'Bags',
                          materialQuantity: '',
                          materialUnitCost: ''
                        });
                        setExpenseFile(null);
                        setIsExpenseModalOpen(true);
                      }}
                    >
                      Material Need – Petty Cash
                    </Button>
                  ) : (
                    <Button
                      icon={Plus}
                      onClick={() => setIsMaterialModalOpen(true)}
                    >
                      Add Material Item
                    </Button>
                  )}                </div>
              </div>

              {/* Material Sub-Division Filter Pills */}
              <div style={{ display: 'flex', gap: '6px', overflowX: 'auto', paddingBottom: '8px', marginBottom: '14px', borderBottom: '1px solid #E2E8F0' }}>
                <button
                  type="button"
                  className={`btn btn-xs ${materialSubDivisionFilter === 'all' ? 'btn-primary' : 'btn-outline'}`}
                  style={{ borderRadius: '16px', padding: '4px 12px', fontSize: '11px', whiteSpace: 'nowrap' }}
                  onClick={() => setMaterialSubDivisionFilter('all')}
                >
                  All Trades ({materials.items.length})
                </button>
                {MATERIAL_SUBDIVISIONS.map(trade => {
                  const count = (materials.items || []).filter(m => (m.subDivision || 'General').toLowerCase() === trade.toLowerCase()).length;
                  return (
                    <button
                      key={trade}
                      type="button"
                      className={`btn btn-xs ${materialSubDivisionFilter.toLowerCase() === trade.toLowerCase() ? 'btn-primary' : 'btn-outline'}`}
                      style={{ borderRadius: '16px', padding: '4px 12px', fontSize: '11px', whiteSpace: 'nowrap' }}
                      onClick={() => setMaterialSubDivisionFilter(trade)}
                    >
                      {trade} ({count})
                    </button>
                  );
                })}
              </div>

              {/* Desktop Table View */}
              <div className="desktop-only-table">
                <div className="table-scroll-hint"> Swipe horizontally to view material inventory </div>
                <div className="table-container">
                  <table>
                    <thead>
                      <tr>
                        <th>Item Name & Trade</th>
                        <th>Source Type</th>
                        <th>Unit</th>
                        <th>Received</th>
                        <th>Used</th>
                        <th>Balance</th>
                        <th>Actions</th>
                        <th>Total Value (₹)</th>
                        <th>Remarks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {materials.items.filter(m => materialSubDivisionFilter === 'all' || (m.subDivision || 'General').toLowerCase() === materialSubDivisionFilter.toLowerCase()).length === 0 ? (
                        <tr><td colSpan="9" style={{ textAlign: 'center', color: '#94A3B8', padding: '32px' }}>No materials found {materialSubDivisionFilter !== 'all' ? `for "${materialSubDivisionFilter}" trade` : ''}.</td></tr>
                      ) : (
                        materials.items.filter(m => materialSubDivisionFilter === 'all' || (m.subDivision || 'General').toLowerCase() === materialSubDivisionFilter.toLowerCase()).map(m => {
                          const sources = [...new Set((m.transactions || []).map(tx => tx.source).filter(Boolean))];
                          if (m.isRental && !sources.includes('rental')) sources.push('rental');
                          if (sources.length === 0) {
                            const isLegacyDirect = m.source === 'direct_purchase' || m.source === 'Direct Purchase' || m.isDirectPurchase || m.remarks?.toLowerCase().includes('direct') || m.remarks?.toLowerCase().includes('invoice');
                            sources.push(isLegacyDirect ? 'direct_purchase' : 'site_stock');
                          }

                          return (
                            <tr key={m._id}>
                              <td>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                  <strong style={{ color: '#0F172A' }}>{m.itemName}</strong>
                                  <span
                                    className="badge"
                                    style={{
                                      backgroundColor: '#F0FDF4',
                                      color: '#166534',
                                      border: '1px solid #BBF7D0',
                                      fontWeight: 600,
                                      fontSize: '10px'
                                    }}
                                  >
                                    {m.subDivision || 'General'}
                                  </span>
                                </div>
                                {(m.isRental || sources.includes('rental')) && (m.perDayRental > 0 || m.acquiredDate) && (
                                  <div style={{ fontSize: '11px', color: '#7C3AED', marginTop: '2px', fontWeight: 500 }}>
                                    ₹{(m.perDayRental || m.unitCost || 0).toLocaleString('en-IN')}/day
                                    {m.acquiredDate && m.returnDate ? ` • ${dayjs(m.acquiredDate).format('DD MMM')} → ${dayjs(m.returnDate).format('DD MMM')} (${m.rentalDays || calcRentalDays(m.acquiredDate, m.returnDate)}d)` : ''}
                                  </div>
                                )}
                              </td>
                              <td>
                                <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap' }}>
                                  {sources.map(src => {
                                    if (src === 'rental') {
                                      return (
                                        <span
                                          key="rental"
                                          className="badge"
                                          style={{
                                            backgroundColor: '#F5F3FF',
                                            color: '#7C3AED',
                                            border: '1px solid #DDD6FE',
                                            fontWeight: 700,
                                            fontSize: '11px',
                                            letterSpacing: '0.02em'
                                          }}
                                        >
                                          RENTAL
                                        </span>
                                      );
                                    }
                                    if (src === 'direct_purchase') {
                                      return (
                                        <span
                                          key="direct"
                                          className="badge"
                                          style={{
                                            backgroundColor: '#EEF2FF',
                                            color: '#4338CA',
                                            border: '1px solid #C7D2FE',
                                            fontWeight: 700,
                                            fontSize: '11px',
                                            letterSpacing: '0.02em'
                                          }}
                                        >
                                          DIRECT PURCHASE
                                        </span>
                                      );
                                    }
                                    if (src === 'petty_cash') {
                                      return (
                                        <span
                                          key="petty"
                                          className="badge"
                                          style={{
                                            backgroundColor: '#FEF3C7',
                                            color: '#B45309',
                                            border: '1px solid #FDE68A',
                                            fontWeight: 700,
                                            fontSize: '11px',
                                            letterSpacing: '0.02em'
                                          }}
                                        >
                                          PETTY CASH
                                        </span>
                                      );
                                    }
                                    return (
                                      <span
                                        key="site"
                                        className="badge"
                                        style={{
                                          backgroundColor: '#F1F5F9',
                                          color: '#475569',
                                          border: '1px solid #E2E8F0',
                                          fontWeight: 600,
                                          fontSize: '11px',
                                          letterSpacing: '0.02em'
                                        }}
                                      >
                                        SITE STOCK
                                      </span>
                                    );
                                  })}
                                </div>
                              </td>
                              <td>{m.unit || '—'}</td>
                              <td style={{ fontWeight: 600 }}>{m.totalReceived}</td>
                              <td style={{ color: '#DC2626' }}>{m.totalUsed}</td>
                              <td style={{ fontWeight: 700, color: m.balance > 0 ? '#059669' : '#DC2626' }}>{m.balance}</td>
                              <td style={{ whiteSpace: 'nowrap' }}>
                                <Button
                                  size="sm"
                                  onClick={() => openMaterialUsageModal(m)}
                                  disabled={project?.status === 'on_hold' && !isSuperAdmin()}
                                >
                                  Record Usage
                                </Button>{' '}
                                <Button
                                  size="sm"
                                  variant="outline"
                                  onClick={() => openMaterialHistoryModal(m)}
                                >
                                  History
                                </Button>
                              </td>
                              <td style={{ fontWeight: 600, color: '#0F172A' }}>₹{(m.balanceValue || 0).toLocaleString('en-IN')}</td>
                              <td style={{ fontSize: '12px', color: '#64748B' }}>
                                {m.remarks || (sources.includes('direct_purchase') ? 'Direct company purchase' : (sources.includes('petty_cash') ? 'Petty cash purchase' : '—'))}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {materials.items.length > 0 && (
                      <tfoot>
                        <tr style={{ fontWeight: 700, backgroundColor: '#F8FAFC' }}>
                          <td colSpan="4">GRAND TOTAL MATERIAL VALUE</td>
                          <td colSpan="5" style={{ color: 'var(--color-brand)', fontSize: '15px' }}>₹{(materials.grandTotal || 0).toLocaleString('en-IN')}</td>
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>

              {/* Mobile Card List (No Horizontal Scroll) */}
              <div className="mobile-only-card-list" style={{ marginTop: '12px' }}>
                {materials.items.filter(m => materialSubDivisionFilter === 'all' || (m.subDivision || 'General').toLowerCase() === materialSubDivisionFilter.toLowerCase()).length === 0 ? (
                  <div style={{ textAlign: 'center', color: '#94A3B8', padding: '32px 16px', fontSize: '13px' }}>
                    No materials found {materialSubDivisionFilter !== 'all' ? `for "${materialSubDivisionFilter}" trade` : ''}.
                  </div>
                ) : (
                  <>
                    {materials.items.filter(m => materialSubDivisionFilter === 'all' || (m.subDivision || 'General').toLowerCase() === materialSubDivisionFilter.toLowerCase()).map(m => {
                      const sources = [...new Set((m.transactions || []).map(tx => tx.source).filter(Boolean))];
                      if (m.isRental && !sources.includes('rental')) sources.push('rental');
                      if (sources.length === 0) {
                        const isLegacyDirect = m.source === 'direct_purchase' || m.source === 'Direct Purchase' || m.isDirectPurchase || m.remarks?.toLowerCase().includes('direct') || m.remarks?.toLowerCase().includes('invoice');
                        sources.push(isLegacyDirect ? 'direct_purchase' : 'site_stock');
                      }

                      return (
                        <div key={m._id} className="mobile-data-card" style={{ padding: '14px' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '8px' }}>
                            <div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                <strong style={{ fontSize: '15px', color: '#0F172A' }}>{m.itemName}</strong>
                                <span
                                  className="badge"
                                  style={{
                                    backgroundColor: '#F0FDF4',
                                    color: '#166534',
                                    border: '1px solid #BBF7D0',
                                    fontWeight: 600,
                                    fontSize: '10px'
                                  }}
                                >
                                  {m.subDivision || 'General'}
                                </span>
                              </div>
                              <div style={{ fontSize: '11px', color: '#64748B', marginTop: '2px' }}>
                                Unit: <strong>{m.unit || 'Units'}</strong>
                              </div>
                              {(m.isRental || sources.includes('rental')) && (m.perDayRental > 0 || m.acquiredDate) && (
                                <div style={{ fontSize: '11px', color: '#7C3AED', marginTop: '2px', fontWeight: 600 }}>
                                  ₹{(m.perDayRental || m.unitCost || 0).toLocaleString('en-IN')}/day
                                  {m.acquiredDate && m.returnDate ? ` • ${dayjs(m.acquiredDate).format('DD MMM')} → ${dayjs(m.returnDate).format('DD MMM')} (${m.rentalDays || calcRentalDays(m.acquiredDate, m.returnDate)}d)` : ''}
                                </div>
                              )}
                            </div>
                            <div style={{ textAlign: 'right' }}>
                              <span style={{ fontSize: '11px', color: '#64748B', display: 'block' }}>Balance Value</span>
                              <strong style={{ fontSize: '14px', color: 'var(--color-brand)' }}>
                                ₹{(m.balanceValue || 0).toLocaleString('en-IN')}
                              </strong>
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '4px', flexWrap: 'wrap', marginBottom: '8px' }}>
                            {sources.map(src => {
                              if (src === 'rental') {
                                return (
                                  <span key="rental" className="badge" style={{ backgroundColor: '#F5F3FF', color: '#7C3AED', border: '1px solid #DDD6FE', fontWeight: 700, fontSize: '10px' }}>
                                    RENTAL
                                  </span>
                                );
                              }
                              if (src === 'direct_purchase') {
                                return (
                                  <span key="direct" className="badge" style={{ backgroundColor: '#EEF2FF', color: '#4338CA', border: '1px solid #C7D2FE', fontWeight: 700, fontSize: '10px' }}>
                                    DIRECT PURCHASE
                                  </span>
                                );
                              }
                              if (src === 'petty_cash') {
                                return (
                                  <span key="petty" className="badge" style={{ backgroundColor: '#FEF3C7', color: '#B45309', border: '1px solid #FDE68A', fontWeight: 700, fontSize: '10px' }}>
                                    PETTY CASH
                                  </span>
                                );
                              }
                              return (
                                <span key="site" className="badge" style={{ backgroundColor: '#F1F5F9', color: '#475569', border: '1px solid #E2E8F0', fontWeight: 600, fontSize: '10px' }}>
                                  SITE STOCK
                                </span>
                              );
                            })}
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '6px', backgroundColor: '#F8FAFC', padding: '8px 10px', borderRadius: '8px', margin: '8px 0', fontSize: '12px', textAlign: 'center' }}>
                            <div>
                              <span style={{ color: '#64748B', display: 'block', fontSize: '11px' }}>Received</span>
                              <strong style={{ color: '#1E293B' }}>{m.totalReceived}</strong>
                            </div>
                            <div>
                              <span style={{ color: '#64748B', display: 'block', fontSize: '11px' }}>Used</span>
                              <strong style={{ color: '#DC2626' }}>{m.totalUsed}</strong>
                            </div>
                            <div>
                              <span style={{ color: '#64748B', display: 'block', fontSize: '11px' }}>Balance</span>
                              <strong style={{ color: m.balance > 0 ? '#059669' : '#DC2626' }}>{m.balance}</strong>
                            </div>
                          </div>

                          <div style={{ display: 'flex', gap: '8px', marginTop: '10px', paddingTop: '8px', borderTop: '1px solid #F1F5F9' }}>
                            <Button
                              size="sm"
                              style={{ flex: 1 }}
                              onClick={() => openMaterialUsageModal(m)}
                              disabled={project?.status === 'on_hold' && !isSuperAdmin()}
                            >
                              Record Usage
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              style={{ flex: 1 }}
                              onClick={() => openMaterialHistoryModal(m)}
                            >
                              History
                            </Button>
                          </div>
                        </div>
                      );
                    })}

                    {/* Total Material Value Card */}
                    <div style={{
                      backgroundColor: '#F8FAFC',
                      borderRadius: '12px',
                      padding: '14px',
                      border: '1px solid #E2E8F0',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      marginTop: '6px'
                    }}>
                      <span style={{ fontWeight: 700, fontSize: '13px', color: '#1E293B' }}>
                        GRAND TOTAL MATERIAL VALUE
                      </span>
                      <strong style={{ color: 'var(--color-brand)', fontSize: '16px' }}>
                        ₹{(materials.grandTotal || 0).toLocaleString('en-IN')}
                      </strong>
                    </div>
                  </>
                )}
              </div>
            </Card>
          </div>
        )
      )}

      {/* TAB 6: SITE EXECUTION */}
      {activeTab === 'execution' && (
        <Card>
          <h3>Site Possession / Readiness Verification (5 Controls)</h3>
          {execution?.updatedBy && (
            <div style={{ fontSize: '12px', color: '#64748B', margin: '4px 0 12px 0' }}>
              ℹ️ Verified by <strong>{execution.updatedBy.name}</strong> ({execution.updatedBy.role?.replace('_', ' ') || 'Supervisor'})
              {execution.updatedAt && ` on ${dayjs(execution.updatedAt).format('DD MMM YYYY, hh:mm A')}`}
            </div>
          )}

          <div className="responsive-grid-2col" style={{ margin: '16px 0' }}>
            <div className="form-group">
              <label>1. Electrical Power Supply</label>
              <select className="input" value={execution?.electricalPowerSupply || 'no'} onChange={(e) => handleUpdateExecution('electricalPowerSupply', e.target.value)}>
                <option value="yes">YES — Power Supply Ready</option>
                <option value="no">NO — No Power</option>
                <option value="partial">Partial</option>
              </select>
            </div>

            <div className="form-group">
              <label>2. Staff Accommodation</label>
              <select className="input" value={execution?.staffAccommodation || 'no'} onChange={(e) => handleUpdateExecution('staffAccommodation', e.target.value)}>
                <option value="yes">YES — Accommodation Arranged</option>
                <option value="no">NO — Not Arranged</option>
                <option value="partial">Partial</option>
              </select>
            </div>

            <div className="form-group">
              <label>3. Washroom Facilities</label>
              <select className="input" value={execution?.washroomFacilities || 'no'} onChange={(e) => handleUpdateExecution('washroomFacilities', e.target.value)}>
                <option value="yes">YES — Washrooms Available</option>
                <option value="no">NO — Not Available</option>
                <option value="partial">Partial</option>
              </select>
            </div>

            <div className="form-group">
              <label>4. Arrangement for Material Purchase</label>
              <select className="input" value={execution?.materialPurchaseArrangement || 'not_ready'} onChange={(e) => handleUpdateExecution('materialPurchaseArrangement', e.target.value)}>
                <option value="ready">READY — Vendors & Accounts Aligned</option>
                <option value="not_ready">NOT READY</option>
                <option value="in_progress">In Progress</option>
              </select>
            </div>
          </div>

          <hr style={{ margin: '20px 0', borderColor: 'var(--color-border)' }} />

          <h3>5. List of Tools at Site</h3>
          <div style={{ display: 'flex', gap: '8px', margin: '12px 0', flexWrap: 'wrap' }}>
            <input className="input" style={{ flex: '1 1 180px' }} placeholder="Tool name e.g. Drill Machine" value={toolNameInput} onChange={(e) => setToolNameInput(e.target.value)} />
            <input className="input" type="number" style={{ width: '90px' }} placeholder="Qty" value={toolQtyInput} onChange={(e) => setToolQtyInput(e.target.value)} />
            <Button size="sm" onClick={handleAddTool}>Add Tool</Button>
          </div>

          {/* Desktop Table View */}
          <div className="desktop-only-table">
            <div className="table-scroll-hint"> Swipe horizontally to view tools </div>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>Tool Name</th>
                    <th>Quantity</th>
                  </tr>
                </thead>
                <tbody>
                  {!execution?.tools || execution.tools.length === 0 ? (
                    <tr><td colSpan="2" style={{ textAlign: 'center', color: '#94A3B8' }}>No tools added to site list.</td></tr>
                  ) : (
                    execution.tools.map(t => (
                      <tr key={t._id}>
                        <td><strong>{t.toolName}</strong></td>
                        <td>{t.quantity}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card List (No Horizontal Scroll) */}
          <div className="mobile-only-card-list" style={{ marginTop: '10px' }}>
            {!execution?.tools || execution.tools.length === 0 ? (
              <div style={{ textAlign: 'center', color: '#94A3B8', padding: '24px', fontSize: '13px' }}>
                No tools added to site list.
              </div>
            ) : (
              execution.tools.map(t => (
                <div key={t._id} className="mobile-data-card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 14px' }}>
                  <strong style={{ fontSize: '14px', color: '#1E293B' }}>{t.toolName}</strong>
                  <span className="badge" style={{ backgroundColor: '#EEF2FF', color: '#4338CA', fontWeight: 700, fontSize: '13px' }}>
                    Qty: {t.quantity}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      )}

      {/* TAB 7: SITE CLOSURE */}
      {activeTab === 'closure' && (
        <div>
          {!closure?.isStarted && (closure?.completedCount || 0) === 0 ? (
            <Card style={{ padding: '40px 24px', textAlign: 'center', maxWidth: '640px', margin: '20px auto' }}>
              <div style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                backgroundColor: '#EFF6FF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px auto',
                color: 'var(--color-brand)'
              }}>
                <CheckCircle2 size={36} />
              </div>
              <h2 style={{ fontSize: '20px', marginBottom: '8px' }}>Start Site Closure Procedure</h2>
              <p className="text-muted" style={{ fontSize: '14px', lineHeight: 1.6, marginBottom: '24px' }}>
                This project is currently marked as <strong>{project.status.toUpperCase()}</strong>.
                When physical on-site work is nearing completion, start the formal closure procedure to unlock the 10-step checklist (including tools audit, mandatory waste clearance photos, min 5 finished site photos, material transfer, and labour wage PDF documentation).
              </p>
              <div style={{ display: 'flex', justifyContent: 'center', gap: '12px' }}>
                <Button
                  variant="primary"
                  icon={PlayCircle}
                  disabled={isStartingClosure || (project.status === 'on_hold' && !isSuperAdmin())}
                  onClick={handleStartClosure}
                >
                  {isStartingClosure ? 'Starting Closure...' : 'Start Closure Procedure'}
                </Button>
              </div>
              {project.status === 'on_hold' && (
                <p style={{ color: '#D97706', fontSize: '12px', marginTop: '12px' }}>
                  ⚠️ Project is currently ON HOLD. Hold must be resumed by admin before closure can begin.
                </p>
              )}
            </Card>
          ) : (
            <Card>
              <div className="mobile-flex-wrap" style={{ marginBottom: '16px', alignItems: 'center' }}>
                <div>
                  <h3 style={{ margin: 0 }}>Project Closure Checklist (10 Requirements)</h3>
                  {closure?.startedBy && (
                    <div style={{ fontSize: '12px', color: '#64748B', marginTop: '4px' }}>
                      Procedure started by <strong>{closure.startedBy.name}</strong> ({closure.startedBy.role?.replace('_', ' ') || 'Supervisor'})
                      {closure.startedAt && ` on ${dayjs(closure.startedAt).format('DD MMM YYYY, hh:mm A')}`}
                      {closure.updatedBy && ` • Last saved by ${closure.updatedBy.name}`}
                    </div>
                  )}
                  <p className="text-muted" style={{ fontSize: '13px', marginTop: '4px' }}>
                    Completed: <strong>{closure?.completedCount || 0}/10</strong> items fulfilled
                  </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Badge variant={closure?.completedCount === 10 ? 'completed' : 'pending'}>
                    {closure?.completedCount === 10 ? 'CLOSED & COMPLETED' : 'IN PROGRESS'}
                  </Badge>
                </div>
              </div>

              {/* Visual Progress Bar */}
              <div style={{ width: '100%', height: '8px', backgroundColor: '#E2E8F0', borderRadius: '4px', overflow: 'hidden', marginBottom: '24px' }}>
                <div style={{
                  width: `${((closure?.completedCount || 0) / 10) * 100}%`,
                  height: '100%',
                  backgroundColor: closure?.completedCount === 10 ? '#16A34A' : 'var(--color-brand)',
                  transition: 'width 0.3s ease'
                }} />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                {/* 1. Tools List */}
                <div className="form-group">
                  <label style={{ fontWeight: 600 }}>1. List of Tools at Site</label>
                  <textarea
                    className="input"
                    rows="2"
                    value={closure?.toolsList || ''}
                    onChange={(e) => setClosure({ ...closure, toolsList: e.target.value })}
                    onBlur={(e) => handleUpdateClosureText('toolsList', e.target.value)}
                    placeholder="Enter inventory of company tools present at site closure..."
                  />
                </div>

                {/* 2. Waste Disposal with Mandatory Photo Proof */}
                <div className="form-group" style={{ padding: '16px', backgroundColor: '#F8FAFC', border: '1px solid var(--color-border)', borderRadius: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ fontWeight: 600, margin: 0 }}>2. Waste Disposal & Site Cleared?</label>
                    <Badge variant={closure?.wasteDisposal?.done && ((closure?.wasteDisposal?.photoUrls?.length || 0) > 0 || wastePhotosFiles.length > 0) ? 'completed' : 'pending'}>
                      {closure?.wasteDisposal?.done ? ((closure?.wasteDisposal?.photoUrls?.length || 0) > 0 || wastePhotosFiles.length > 0 ? 'Verified & Completed' : 'Photo Required') : 'Pending'}
                    </Badge>
                  </div>

                  <select
                    className="input"
                    value={closure?.wasteDisposal?.done ? 'true' : 'false'}
                    onChange={(e) => {
                      const isYes = e.target.value === 'true';
                      setClosure({
                        ...closure,
                        wasteDisposal: { ...closure?.wasteDisposal, done: isYes }
                      });
                      if (!isYes) {
                        handleUpdateClosureText('wasteDisposalDone', 'false');
                      }
                    }}
                    style={{ marginBottom: '10px' }}
                  >
                    <option value="false">NO — Waste disposal pending</option>
                    <option value="true">YES — Site cleared & debris removed</option>
                  </select>

                  {/* Mandatory photo submission when YES */}
                  {closure?.wasteDisposal?.done && (
                    <div style={{
                      padding: '12px 14px',
                      backgroundColor: '#F0FDF4',
                      border: '1px solid #BBF7D0',
                      borderRadius: '6px'
                    }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                        <span style={{ fontWeight: 600, fontSize: '13px', color: '#166534' }}>
                          📷 Proof of Waste Disposal (Mandatory for YES) *
                        </span>
                        <span style={{ fontSize: '11px', color: '#15803D', fontWeight: 600 }}>
                          {(closure?.wasteDisposal?.photoUrls?.length || 0) + wastePhotosFiles.length > 0 ? '✓ Proof Attached' : '⚠️ Photo required to save'}
                        </span>
                      </div>

                      {closure?.wasteDisposal?.photoUrls?.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                          {closure.wasteDisposal.photoUrls.map((url, idx) => (
                            <div key={idx} style={{ position: 'relative', width: '70px', height: '70px', borderRadius: '4px', overflow: 'hidden', border: '1px solid #CBD5E1' }}>
                              <img src={url} alt="Waste clearance" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              <button
                                type="button"
                                onClick={() => handleRemoveClosurePhoto(url, 'waste')}
                                style={{
                                  position: 'absolute', top: 2, right: 2,
                                  backgroundColor: 'rgba(0,0,0,0.65)', color: '#FFF',
                                  border: 'none', borderRadius: '50%', width: '18px', height: '18px',
                                  cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px'
                                }}
                                title="Remove photo"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <input
                        type="file"
                        multiple
                        accept="image/*"
                        onChange={(e) => setWastePhotosFiles(Array.from(e.target.files || []))}
                        className="input"
                        style={{ backgroundColor: '#FFF' }}
                      />
                      {wastePhotosFiles.length > 0 && (
                        <div style={{ fontSize: '12px', color: '#16A34A', marginTop: '6px' }}>
                          ✓ {wastePhotosFiles.length} new waste photo(s) selected
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* 3. Returned Rented Tools */}
                <div className="form-group" style={{ padding: '16px', backgroundColor: '#F8FAFC', border: '1px solid var(--color-border)', borderRadius: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ fontWeight: 600, margin: 0 }}>3. Returned Rented Tools?</label>
                    <Badge variant={closure?.rentedToolsReturned?.done ? 'completed' : 'pending'}>
                      {closure?.rentedToolsReturned?.done ? 'Returned' : 'Pending Return'}
                    </Badge>
                  </div>
                  <select
                    className="input"
                    value={closure?.rentedToolsReturned?.done ? 'true' : 'false'}
                    onChange={(e) => handleUpdateClosureText('rentedToolsReturnedDone', e.target.value)}
                    style={{ marginBottom: '10px' }}
                  >
                    <option value="false">NO — Rented tools pending return</option>
                    <option value="true">YES — All rented tools returned</option>
                  </select>

                  {closure?.rentedToolsReturned?.photoUrl && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                      <img src={closure.rentedToolsReturned.photoUrl} alt="Return receipt" style={{ width: '50px', height: '50px', objectFit: 'cover', borderRadius: '4px' }} />
                      <span style={{ fontSize: '12px', color: 'var(--color-text-secondary)' }}>Return slip / receipt attached</span>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => setRentedToolPhotoFile(e.target.files?.[0] || null)}
                    className="input"
                    style={{ backgroundColor: '#FFF' }}
                  />
                  {rentedToolPhotoFile && (
                    <div style={{ fontSize: '12px', color: '#16A34A', marginTop: '4px' }}>
                      ✓ New receipt photo selected: {rentedToolPhotoFile.name}
                    </div>
                  )}
                </div>

                {/* 4. Completed Site Photographs (Minimum 5 Photos) */}
                <div className="form-group" style={{ padding: '16px', backgroundColor: '#F8FAFC', border: '1px solid var(--color-border)', borderRadius: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label style={{ fontWeight: 600, margin: 0 }}>4. Completed Site Photographs (Minimum 5 Photos)</label>
                    <Badge variant={(closure?.completedSitePhotos?.length || 0) + sitePhotosFiles.length >= 5 ? 'completed' : 'pending'}>
                      Photos: {(closure?.completedSitePhotos?.length || 0) + sitePhotosFiles.length}/5 {(closure?.completedSitePhotos?.length || 0) + sitePhotosFiles.length >= 5 ? '✓ Fulfilled' : '⚠️ Min 5 required'}
                    </Badge>
                  </div>
                  <p className="text-muted" style={{ fontSize: '12px', marginBottom: '12px' }}>
                    Capture finished angles, rooms, exterior elevation, and detailed work (minimum 5 photographs mandatory for completion).
                  </p>

                  {closure?.completedSitePhotos?.length > 0 && (
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(85px, 1fr))', gap: '10px', marginBottom: '12px' }}>
                      {closure.completedSitePhotos.map((url, idx) => (
                        <div key={idx} style={{ position: 'relative', width: '100%', height: '80px', borderRadius: '6px', overflow: 'hidden', border: '1px solid #CBD5E1' }}>
                          <img src={url} alt={`Site photo ${idx + 1}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          <button
                            type="button"
                            onClick={() => handleRemoveClosurePhoto(url, 'site')}
                            style={{
                              position: 'absolute', top: 2, right: 2,
                              backgroundColor: 'rgba(0,0,0,0.65)', color: '#FFF',
                              border: 'none', borderRadius: '50%', width: '20px', height: '20px',
                              cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '12px'
                            }}
                            title="Remove photo"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={(e) => setSitePhotosFiles(Array.from(e.target.files || []))}
                    className="input"
                    style={{ backgroundColor: '#FFF' }}
                  />
                  {sitePhotosFiles.length > 0 && (
                    <div style={{ fontSize: '12px', color: '#16A34A', marginTop: '6px' }}>
                      ✓ {sitePhotosFiles.length} new site photo(s) selected for upload on save
                    </div>
                  )}
                </div>

                {/* 5. Pending Vendor Payments */}
                <div className="form-group">
                  <label style={{ fontWeight: 600 }}>5. Pending Vendor Payments</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '12px' }}>
                    <input
                      className="input"
                      placeholder="Vendor payment details & description..."
                      value={closure?.pendingVendorPayments?.description || ''}
                      onChange={(e) => setClosure({
                        ...closure,
                        pendingVendorPayments: { ...closure?.pendingVendorPayments, description: e.target.value }
                      })}
                      onBlur={(e) => handleUpdateClosureText('pendingVendorPaymentsDesc', e.target.value)}
                    />
                    <input
                      type="number"
                      className="input"
                      placeholder="Amount (₹)"
                      value={closure?.pendingVendorPayments?.amount || ''}
                      onChange={(e) => setClosure({
                        ...closure,
                        pendingVendorPayments: { ...closure?.pendingVendorPayments, amount: e.target.value }
                      })}
                      onBlur={(e) => handleUpdateClosureText('pendingVendorPaymentsAmount', e.target.value)}
                    />
                  </div>
                </div>

                {/* 6. Balance Materials */}
                <div className="form-group">
                  <label style={{ fontWeight: 600 }}>6. Balance Materials at Site</label>
                  <textarea
                    className="input"
                    rows="2"
                    value={closure?.balanceMaterials || ''}
                    onChange={(e) => setClosure({ ...closure, balanceMaterials: e.target.value })}
                    onBlur={(e) => handleUpdateClosureText('balanceMaterials', e.target.value)}
                    placeholder="List leftover materials, quantities, condition..."
                  />
                </div>

                {/* 7. Electrical DB Marking */}
                <div className="form-group">
                  <label style={{ fontWeight: 600 }}>7. Electrical DB Marking Completed?</label>
                  <select
                    className="input"
                    value={closure?.electricalDbMarking ? 'true' : 'false'}
                    onChange={(e) => handleUpdateClosureText('electricalDbMarking', e.target.value)}
                  >
                    <option value="false">NO — DB markings pending</option>
                    <option value="true">YES — Distribution board circuits labelled</option>
                  </select>
                </div>

                {/* 8. Transfer of Balance Materials */}
                <div className="form-group">
                  <label style={{ fontWeight: 600 }}>8. Transfer of Balance Materials</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '12px' }}>
                    <select
                      className="input"
                      value={closure?.materialTransfer?.destination || ''}
                      onChange={(e) => handleUpdateClosureText('materialTransferDestination', e.target.value)}
                    >
                      <option value="">Select Destination...</option>
                      <option value="godown">Godown / Warehouse</option>
                      <option value="new_site">New Site Transfer</option>
                      <option value="other">Other</option>
                    </select>
                    <input
                      className="input"
                      placeholder="Destination details or note..."
                      value={closure?.materialTransfer?.destinationNote || ''}
                      onChange={(e) => setClosure({
                        ...closure,
                        materialTransfer: { ...closure?.materialTransfer, destinationNote: e.target.value }
                      })}
                      onBlur={(e) => handleUpdateClosureText('materialTransferNote', e.target.value)}
                    />
                  </div>
                </div>

                {/* 9. Petty Cash Closure */}
                <div className="form-group" style={{ padding: '16px', backgroundColor: '#F8FAFC', border: '1px solid var(--color-border)', borderRadius: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ fontWeight: 600, margin: 0 }}>9. Petty Cash Closure & Hand-in</label>
                    <Badge variant={closure?.pettyCashClosure?.finalAmount != null ? 'completed' : 'pending'}>
                      {closure?.pettyCashClosure?.finalAmount != null ? 'Settled' : 'Pending Settlement'}
                    </Badge>
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--color-text-secondary)', marginBottom: '8px' }}>
                    System Petty Cash Balance: <strong>₹{(financials?.totalPettyCashBalance || 0).toLocaleString('en-IN')}</strong>
                  </div>
                  <input
                    type="number"
                    className="input"
                    placeholder="Enter final cash handed in / settled (₹)..."
                    value={closure?.pettyCashClosure?.finalAmount != null ? closure.pettyCashClosure.finalAmount : ''}
                    onChange={(e) => setClosure({
                      ...closure,
                      pettyCashClosure: { finalAmount: e.target.value }
                    })}
                    onBlur={(e) => handleUpdateClosureText('pettyCashClosureFinalAmount', e.target.value)}
                  />
                </div>

                {/* 10. Labour Payment Details & PDF Submission */}
                <div className="form-group" style={{ padding: '16px', backgroundColor: '#F8FAFC', border: '1px solid var(--color-border)', borderRadius: '6px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <label style={{ fontWeight: 600, margin: 0 }}>10. Labour Payment Details & PDF Submission</label>
                    <Badge variant={closure?.labourPayment?.details || closure?.labourPayment?.fileUrl || labourPaymentFile ? 'completed' : 'pending'}>
                      {closure?.labourPayment?.fileUrl ? 'PDF Submitted' : (closure?.labourPayment?.details ? 'Details Provided' : 'Pending')}
                    </Badge>
                  </div>

                  <textarea
                    className="input"
                    rows="2"
                    value={closure?.labourPayment?.details || ''}
                    onChange={(e) => setClosure({
                      ...closure,
                      labourPayment: { ...closure?.labourPayment, details: e.target.value }
                    })}
                    onBlur={(e) => handleUpdateClosureText('labourPaymentDetails', e.target.value)}
                    placeholder="Labour payment remarks, wage settlement summary, worker sign-off..."
                    style={{ marginBottom: '12px' }}
                  />

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <label style={{ fontSize: '13px', fontWeight: 600, color: 'var(--color-text-primary)' }}>
                      📄 Labour Payment Details PDF Submission:
                    </label>

                    {closure?.labourPayment?.fileUrl && (
                      <div style={{ marginBottom: '8px' }}>
                        <a
                          href={closure.labourPayment.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-sm btn-outline"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            color: '#2563EB',
                            borderColor: '#BFDBFE',
                            backgroundColor: '#EFF6FF'
                          }}
                        >
                          <FileText size={14} />
                          <span>View Uploaded Labour Payment Document (PDF)</span>
                          <ExternalLink size={12} />
                        </a>
                      </div>
                    )}

                    <input
                      type="file"
                      accept=".pdf,application/pdf"
                      onChange={(e) => setLabourPaymentFile(e.target.files?.[0] || null)}
                      className="input"
                      style={{ backgroundColor: '#FFF' }}
                    />
                    {labourPaymentFile && (
                      <div style={{ fontSize: '12px', color: '#16A34A', marginTop: '4px' }}>
                        ✓ PDF Document Selected: <strong>{labourPaymentFile.name}</strong> ({(labourPaymentFile.size / 1024).toFixed(1)} KB)
                      </div>
                    )}
                  </div>
                </div>

                {/* Save Progress Button */}
                <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '16px', borderTop: '1px solid var(--color-border)' }}>
                  <Button
                    variant="primary"
                    icon={Upload}
                    onClick={handleSaveClosureMultipart}
                    isLoading={isSavingClosure}
                    loadingText="Saving & Uploading Files..."
                    disabled={project.status === 'on_hold' && !isSuperAdmin()}
                  >
                    Save Site Closure Progress & Upload Files
                  </Button>
                </div>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* TAB 8: SCHEDULE */}
      {activeTab === 'schedule' && (
        <ScheduleTab projectId={projectId} />
      )}

      {/* MODALS */}
      {/* Worker Quick Create */}
      <Modal
        isOpen={isWorkerModalOpen}
        onClose={() => setIsWorkerModalOpen(false)}
        title="Quick Add Worker to Attendance"
        footer={<Button variant="primary" onClick={handleCreateWorker} isLoading={isCreatingWorker} loadingText="Saving Worker...">Save & Add to Attendance</Button>}
      >
        <form onSubmit={handleCreateWorker} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {/* Duplicate Worker Alert Banner */}
          {newWorkerForm.name && (workersList.some(w => w.name?.toLowerCase() === newWorkerForm.name.trim().toLowerCase()) || globalWorkerResults.some(w => w.name?.toLowerCase() === newWorkerForm.name.trim().toLowerCase())) && (
            <div style={{
              padding: '10px 12px',
              backgroundColor: '#EFF6FF',
              border: '1px solid #BFDBFE',
              borderRadius: '6px',
              fontSize: '12px',
              color: '#1E40AF',
              display: 'flex',
              alignItems: 'center',
              gap: '8px'
            }}>
              <AlertCircle size={16} color="#2563EB" style={{ flexShrink: 0 }} />
              <div>
                A worker named <strong>"{newWorkerForm.name}"</strong> already exists in the company master. Submitting will link and add the existing worker instead of creating a duplicate.
              </div>
            </div>
          )}

          <div className="form-group">
            <label>Worker Full Name *</label>
            <input
              className="input"
              value={newWorkerForm.name}
              onChange={(e) => setNewWorkerForm({ ...newWorkerForm, name: e.target.value })}
              placeholder="e.g. Ramesh Kumar"
              required
            />
          </div>

          <div className="responsive-grid-2col" style={{ gap: '12px' }}>
            <div className="form-group">
              <label>Skill / Trade</label>
              <input
                className="input"
                value={newWorkerForm.skill}
                onChange={(e) => setNewWorkerForm({ ...newWorkerForm, skill: e.target.value })}
                placeholder="Carpenter, Electrician, Painter, Helper"
              />
            </div>

            <div className="form-group">
              <label>Daily Rate (₹) {(newWorkerForm.workerType === 'contractor' || newWorkerForm.workerType === 'contract') ? '(Optional / 0)' : '*'}</label>
              <input
                type="number"
                min="0"
                className="input"
                value={newWorkerForm.dailyRate}
                onChange={(e) => setNewWorkerForm({ ...newWorkerForm, dailyRate: e.target.value })}
                placeholder="0 for Contractor or 800"
              />
            </div>
          </div>

          <div className="responsive-grid-2col" style={{ gap: '12px' }}>
            <div className="form-group">
              <label>Phone Number</label>
              <input
                className="input"
                value={newWorkerForm.phone || ''}
                onChange={(e) => setNewWorkerForm({ ...newWorkerForm, phone: e.target.value })}
                placeholder="10-digit mobile number"
              />
            </div>

            <div className="form-group">
              <label>Worker Category</label>
              <select
                className="input"
                value={newWorkerForm.workerType || 'daily_wage'}
                onChange={(e) => {
                  const nextType = e.target.value;
                  setNewWorkerForm({
                    ...newWorkerForm,
                    workerType: nextType,
                    dailyRate: nextType === 'contractor' || nextType === 'contract' ? 0 : (newWorkerForm.dailyRate || 800),
                  });
                }}
              >
                <option value="daily_wage">Daily Wage</option>
                <option value="contractor">Contractor</option>
                <option value="contract">Contract</option>
                <option value="permanent">Permanent Staff</option>
                <option value="vendor_supplied">Vendor Supplied</option>
              </select>
            </div>
          </div>

          <div className="form-group">
            <label>Vendor / Contractor Team Name (Optional)</label>
            <input
              className="input"
              value={newWorkerForm.vendorName || ''}
              onChange={(e) => setNewWorkerForm({ ...newWorkerForm, vendorName: e.target.value })}
              placeholder="e.g. Dinu and team, Local Contract Team"
            />
          </div>

          <p className="text-muted text-xs" style={{ margin: '4px 0' }}>
            💡 This worker will be registered in the company master and automatically added to today's site attendance with the specified daily wage amount.
          </p>
        </form>
      </Modal>

      {/* Add Direct Purchase */}
      <Modal isOpen={isPurchaseModalOpen} onClose={() => setIsPurchaseModalOpen(false)} title="Add Direct Company Purchase" footer={<Button onClick={handleAddPurchase} isLoading={isSubmittingPurchase} loadingText="Adding Direct Purchase...">Add Direct Purchase</Button>}>
        <form onSubmit={handleAddPurchase} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{
            padding: '10px 14px',
            backgroundColor: '#F0FDF4',
            border: '1px solid #BBF7D0',
            borderRadius: '6px',
            color: '#166534',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px'
          }}>
            <ShieldCheck size={16} color="#16A34A" style={{ flexShrink: 0 }} />
            <div>
              <strong>Company Invoice Purchase:</strong> This expense is paid directly through corporate accounts and will <strong>not deduct from the site's petty cash balance</strong>.
            </div>
          </div>

          <div className="responsive-grid-2col" style={{ gap: '12px' }}>
            <div className="form-group">
              <label>Purchase Category *</label>
              <select
                className="input"
                value={purchaseForm.category}
                onChange={(e) => {
                  const cat = e.target.value;
                  const isRentCat = cat === 'tools_rental' || cat === 'rental' || cat === 'Rental';
                  const isLabourCat = cat === 'labour' || cat === 'contract_labour' || cat === 'Labour / Contractor Charges' || cat === 'Subcontractor & Services';
                  if (isLabourCat && workersList.length === 0) {
                    loadProjectWorkers();
                  }
                  const isMat = cat === 'material';
                  const days = calcRentalDays(purchaseForm.acquiredDate, purchaseForm.returnDate);
                  const qty = Number(purchaseForm.materialQuantity) || 1;
                  const rate = Number(purchaseForm.perDayRental || purchaseForm.materialUnitCost) || 0;
                  const nextAmt = isRentCat && rate > 0 ? (qty * rate * days).toFixed(2) : purchaseForm.amount;
                  setPurchaseForm({
                    ...purchaseForm,
                    category: cat,
                    isRental: isRentCat,
                    isMaterialPurchase: false,
                    amount: nextAmt,
                    materialName: isMat ? purchaseForm.materialName : '',
                    ...(!isMat ? { selectedItemId: '', isNewMaterial: false, materialQuantity: '', materialUnitCost: '' } : {}),
                    ...(!isLabourCat ? { selectedWorkerId: '', isNewWorker: false, newWorkerName: '', newWorkerPhone: '', newWorkerSkill: 'General', newWorkerType: 'contractor', newWorkerDailyRate: '', newWorkerVendorName: '' } : {})
                  });
                }}
                required
              >
                {UNIFIED_EXPENSE_CATEGORIES.map(c => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label>Vendor / Supplier / Description</label>
              <input
                className="input"
                placeholder="e.g. UltraTech Dealer / Contractor Note"
                value={purchaseForm.description}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, description: e.target.value })}
              />
            </div>
          </div>

          {purchaseForm.category === 'material' && (
            <div className="form-group">
              <label style={{ fontWeight: 600, fontSize: '12px', color: '#1E293B' }}>Material Trade / Sub-Division *</label>
              <select
                className="input"
                value={purchaseForm.subDivision || 'General'}
                onChange={(e) => setPurchaseForm({ ...purchaseForm, subDivision: e.target.value })}
              >
                {MATERIAL_SUBDIVISIONS.map(trade => (
                  <option key={trade} value={trade}>{trade}</option>
                ))}
              </select>
            </div>
          )}

          {(purchaseForm.category === 'labour' || purchaseForm.category === 'contract_labour' || purchaseForm.category === 'Labour / Contractor Charges' || purchaseForm.category === 'Subcontractor & Services') && (
            <div style={{
              backgroundColor: '#F0F9FF',
              border: '1px solid #BAE6FD',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#0369A1', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Link to Project Worker / Contractor (Optional)</span>
                <span style={{ fontSize: '11px', backgroundColor: '#E0F2FE', color: '#0284C7', padding: '2px 8px', borderRadius: '12px' }}>
                  Aggregates in Labour Charge — Employee Total
                </span>
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Labour Trade / Sub-Category *</label>
                <select
                  className="input"
                  value={purchaseForm.subDivision || 'General'}
                  onChange={(e) => {
                    const trade = e.target.value;
                    setPurchaseForm({
                      ...purchaseForm,
                      subDivision: trade,
                      ...(purchaseForm.isNewWorker ? { newWorkerSkill: trade } : {})
                    });
                  }}
                >
                  {LABOUR_SUBDIVISIONS.map(trade => (
                    <option key={trade} value={trade}>{trade}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Select Worker / Contractor or Create New</label>
                <select
                  className="input"
                  value={purchaseForm.selectedWorkerId || (purchaseForm.isNewWorker ? '__new_worker__' : '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__new_worker__') {
                      setPurchaseForm({
                        ...purchaseForm,
                        selectedWorkerId: '',
                        isNewWorker: true,
                        newWorkerName: '',
                        newWorkerPhone: '',
                        newWorkerSkill: purchaseForm.subDivision || 'General',
                        newWorkerType: 'contractor',
                        newWorkerDailyRate: '',
                        newWorkerVendorName: ''
                      });
                    } else if (val === '') {
                      setPurchaseForm({
                        ...purchaseForm,
                        selectedWorkerId: '',
                        isNewWorker: false
                      });
                    } else {
                      const w = (workersList || []).find(item => item._id === val);
                      const matchedTrade = LABOUR_SUBDIVISIONS.find(t => w?.skill && t.toLowerCase() === w.skill.toLowerCase()) || purchaseForm.subDivision || 'General';
                      setPurchaseForm({
                        ...purchaseForm,
                        selectedWorkerId: val,
                        subDivision: matchedTrade,
                        isNewWorker: false,
                        description: purchaseForm.description || (w ? `Labour payment: ${w.name}${w.skill ? ` (${w.skill})` : ''}` : '')
                      });
                    }
                  }}
                >
                  <option value="">— Optional: Select existing project worker / contractor —</option>
                  {(workersList || []).map(w => (
                    <option key={w._id} value={w._id}>
                      {w.name} ({w.skill || 'General'} • {(w.workerType || 'daily_wage').replace('_', ' ')}{w.vendorName ? ` • ${w.vendorName}` : ''})
                    </option>
                  ))}
                  <option value="__new_worker__">+ Create New Worker / Contractor & Link</option>
                </select>
              </div>

              {purchaseForm.isNewWorker && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: '#FFFFFF', padding: '10px', borderRadius: '6px', border: '1px solid #BAE6FD' }}>
                  <div className="responsive-grid-2col" style={{ gap: '8px' }}>
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Worker / Contractor Name *</label>
                      <input
                        className="input"
                        placeholder="e.g. Dinu and team / Sarfraz"
                        value={purchaseForm.newWorkerName}
                        onChange={(e) => setPurchaseForm({ ...purchaseForm, newWorkerName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Skill / Trade *</label>
                      <select
                        className="input"
                        value={purchaseForm.newWorkerSkill || purchaseForm.subDivision || 'General'}
                        onChange={(e) => setPurchaseForm({ ...purchaseForm, newWorkerSkill: e.target.value, subDivision: e.target.value })}
                      >
                        {LABOUR_SUBDIVISIONS.map(trade => (
                          <option key={trade} value={trade}>{trade}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="responsive-grid-3col" style={{ gap: '8px' }}>
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Worker Type</label>
                      <select
                        className="input"
                        value={purchaseForm.newWorkerType}
                        onChange={(e) => setPurchaseForm({ ...purchaseForm, newWorkerType: e.target.value })}
                      >
                        <option value="contractor">Contractor / Contract Team</option>
                        <option value="daily_wage">Daily Wage Worker</option>
                        <option value="vendor_supplied">Vendor Supplied</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Phone Number (Optional)</label>
                      <input
                        className="input"
                        placeholder="10-digit phone"
                        value={purchaseForm.newWorkerPhone}
                        onChange={(e) => setPurchaseForm({ ...purchaseForm, newWorkerPhone: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Daily Rate (₹, 0 for Contract)</label>
                      <input
                        type="number"
                        min="0"
                        className="input"
                        placeholder="0"
                        value={purchaseForm.newWorkerDailyRate}
                        onChange={(e) => setPurchaseForm({ ...purchaseForm, newWorkerDailyRate: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Contractor / Duty Note (Optional)</label>
                    <input
                      className="input"
                      placeholder="e.g. Dinu and team, sarfraz-6duty, local team(contract)"
                      value={purchaseForm.newWorkerVendorName}
                      onChange={(e) => setPurchaseForm({ ...purchaseForm, newWorkerVendorName: e.target.value })}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {(purchaseForm.isRental || purchaseForm.category === 'Rental') && (
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', fontSize: '13px', fontWeight: 600, color: '#6D28D9', backgroundColor: '#F5F3FF', border: '1px solid #DDD6FE', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={Boolean(purchaseForm.useRentalCalc)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    const days = calcRentalDays(purchaseForm.acquiredDate, purchaseForm.returnDate);
                    const qty = Number(purchaseForm.materialQuantity) || 1;
                    const rate = Number(purchaseForm.perDayRental || purchaseForm.materialUnitCost) || 0;
                    const nextAmt = checked && rate > 0 ? (qty * rate * days).toFixed(2) : purchaseForm.amount;
                    setPurchaseForm({
                      ...purchaseForm,
                      useRentalCalc: checked,
                      amount: nextAmt
                    });
                  }}
                />
                <span>Calculate Rental by Per-Day Rate & Acquired/Return Dates (Optional)</span>
              </div>
              <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '12px', backgroundColor: purchaseForm.useRentalCalc ? '#DDD6FE' : '#E2E8F0', color: purchaseForm.useRentalCalc ? '#5B21B6' : '#64748B' }}>
                {purchaseForm.useRentalCalc ? 'Auto Per-Day Calc' : 'Flat Amount (Opted Out)'}
              </span>
            </label>
          )}

          {(purchaseForm.isRental || purchaseForm.category === 'Rental') && purchaseForm.useRentalCalc && (
            <div style={{ backgroundColor: '#F5F3FF', padding: '12px', borderRadius: '6px', border: '1px solid #DDD6FE', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="responsive-grid-3col" style={{ gap: '10px' }}>
                <div className="form-group">
                  <label style={{ fontWeight: 600, fontSize: '12px', color: '#5B21B6' }}>Per Day Rental Rate (₹/day)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="input"
                    placeholder="e.g. 500"
                    value={purchaseForm.perDayRental}
                    onChange={(e) => {
                      const perDay = e.target.value;
                      const days = calcRentalDays(purchaseForm.acquiredDate, purchaseForm.returnDate);
                      const qty = Number(purchaseForm.materialQuantity) || 1;
                      const amt = perDay ? (qty * Number(perDay) * days).toFixed(2) : purchaseForm.amount;
                      setPurchaseForm({
                        ...purchaseForm,
                        perDayRental: perDay,
                        materialUnitCost: perDay,
                        amount: amt
                      });
                    }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontWeight: 600, fontSize: '12px', color: '#5B21B6' }}>Acquired Date</label>
                  <input
                    type="date"
                    className="input"
                    value={purchaseForm.acquiredDate}
                    onChange={(e) => {
                      const acq = e.target.value;
                      const days = calcRentalDays(acq, purchaseForm.returnDate);
                      const qty = Number(purchaseForm.materialQuantity) || 1;
                      const rate = Number(purchaseForm.perDayRental || purchaseForm.materialUnitCost) || 0;
                      const amt = rate > 0 ? (qty * rate * days).toFixed(2) : purchaseForm.amount;
                      setPurchaseForm({ ...purchaseForm, acquiredDate: acq, amount: amt });
                    }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontWeight: 600, fontSize: '12px', color: '#5B21B6' }}>Return Date</label>
                  <input
                    type="date"
                    className="input"
                    value={purchaseForm.returnDate}
                    onChange={(e) => {
                      const ret = e.target.value;
                      const days = calcRentalDays(purchaseForm.acquiredDate, ret);
                      const qty = Number(purchaseForm.materialQuantity) || 1;
                      const rate = Number(purchaseForm.perDayRental || purchaseForm.materialUnitCost) || 0;
                      const amt = rate > 0 ? (qty * rate * days).toFixed(2) : purchaseForm.amount;
                      setPurchaseForm({ ...purchaseForm, returnDate: ret, amount: amt });
                    }}
                  />
                </div>
              </div>
              <div style={{ fontSize: '12px', color: '#5B21B6', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#EDE9FE', padding: '6px 10px', borderRadius: '4px' }}>
                <span>
                  Rental Duration: <strong>{calcRentalDays(purchaseForm.acquiredDate, purchaseForm.returnDate)} day(s)</strong>
                  {purchaseForm.materialQuantity ? ` × Qty ${purchaseForm.materialQuantity}` : ' × Qty 1'}
                  {purchaseForm.perDayRental ? ` × ₹${purchaseForm.perDayRental}/day` : ''}
                </span>
                <strong>Auto Total: ₹{Number(purchaseForm.amount || 0).toLocaleString('en-IN')}</strong>
              </div>
            </div>
          )}

          {purchaseForm.category === 'material' && (
            <>
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600, color: '#3730A3', backgroundColor: '#EEF2FF', padding: '8px 12px', borderRadius: '6px', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={purchaseForm.isMaterialPurchase}
                  onChange={(e) => setPurchaseForm({ ...purchaseForm, isMaterialPurchase: e.target.checked })}
                />
                Link & Add to Site Material Inventory (Tagged as DIRECT PURCHASE)
              </label>

              {purchaseForm.isMaterialPurchase && (
                <div style={{ backgroundColor: '#F8FAFC', padding: '12px', borderRadius: '6px', border: '1px solid #E2E8F0', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                  {/* ── Material Selector ── */}
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '12px' }}>Material Item *</label>
                    <select
                      className="input"
                      value={purchaseForm.selectedItemId || (purchaseForm.isNewMaterial ? '__new__' : '')}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '__new__') {
                          setPurchaseForm({ ...purchaseForm, selectedItemId: '', isNewMaterial: true, materialName: '', materialUnit: 'Bags' });
                        } else if (val === '') {
                          setPurchaseForm({ ...purchaseForm, selectedItemId: '', isNewMaterial: false, materialName: '', materialUnit: 'Bags' });
                        } else {
                          const item = (materials?.items || []).find(i => i._id === val);
                          setPurchaseForm({
                            ...purchaseForm,
                            selectedItemId: val,
                            isNewMaterial: false,
                            materialName: item?.itemName || '',
                            materialUnit: item?.unit || 'Bags',
                            subDivision: item?.subDivision || purchaseForm.subDivision || 'General'
                          });
                        }
                      }}
                    >
                      <option value="">— Select existing item to restock —</option>
                      {(materials?.items || []).map(item => (
                        <option key={item._id} value={item._id}>
                          {item.itemName} [{item.subDivision || 'General'}] (Balance: {item.balance ?? 0} {item.unit || ''})
                        </option>
                      ))}
                      <option value="__new__">+ Register New Material Item</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '12px' }}>Material Trade / Sub-Division *</label>
                    <select
                      className="input"
                      value={purchaseForm.subDivision || 'General'}
                      onChange={(e) => setPurchaseForm({ ...purchaseForm, subDivision: e.target.value })}
                    >
                      {MATERIAL_SUBDIVISIONS.map(trade => (
                        <option key={trade} value={trade}>{trade}</option>
                      ))}
                    </select>
                  </div>

                  {/* Restock info banner */}
                  {purchaseForm.selectedItemId && (() => {
                    const sel = (materials?.items || []).find(i => i._id === purchaseForm.selectedItemId);
                    return sel ? (
                      <div style={{ padding: '8px 12px', backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '6px', fontSize: '12px', color: '#1D4ED8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                        ℹ️ <span>Restocking <strong>{sel.itemName}</strong> — Current stock: <strong>{sel.balance ?? 0} {sel.unit || ''}</strong>. This quantity will be added to the existing balance.</span>
                      </div>
                    ) : null;
                  })()}

                  {/* New material name input + duplicate warning */}
                  {purchaseForm.isNewMaterial && (
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px' }}>New Material Name *</label>
                      <input
                        className="input"
                        placeholder="e.g. UltraTech 53 Grade Cement / 12mm TMT Steel"
                        value={purchaseForm.materialName}
                        onChange={(e) => setPurchaseForm({ ...purchaseForm, materialName: e.target.value })}
                        required
                      />
                      {purchaseForm.materialName?.trim() && (materials?.items || []).some(
                        i => i.itemName.toLowerCase() === purchaseForm.materialName.trim().toLowerCase()
                      ) && (
                          <div style={{ marginTop: '4px', padding: '6px 10px', backgroundColor: '#FEF3C7', border: '1px solid #FCD34D', borderRadius: '4px', fontSize: '11px', color: '#92400E' }}>
                            ⚠️ <strong>"{purchaseForm.materialName}"</strong> already exists in site inventory. Select it from the dropdown above to merge stock, or use a distinct name.
                          </div>
                        )}
                    </div>
                  )}

                  <div className="responsive-grid-3col" style={{ gap: '10px' }}>
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px' }}>Unit *</label>
                      <select
                        className="input"
                        value={purchaseForm.materialUnit || 'Bags'}
                        disabled={!!purchaseForm.selectedItemId}
                        onChange={(e) => setPurchaseForm({ ...purchaseForm, materialUnit: e.target.value })}
                        style={purchaseForm.selectedItemId ? { backgroundColor: '#F1F5F9', color: '#64748B', cursor: 'not-allowed' } : {}}
                      >
                        <option value="Bags">Bags</option>
                        <option value="Tons">Tons</option>
                        <option value="Kg">Kg</option>
                        <option value="Liters">Liters</option>
                        <option value="Sq.Ft">Sq.Ft</option>
                        <option value="Pieces">Pieces / Nos</option>
                        <option value="Brass">Brass</option>
                        <option value="Trips">Trips / Loads</option>
                        <option value="Meters">Meters</option>
                        <option value="Units">Units / Boxes</option>
                      </select>
                    </div>

                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px' }}>Quantity Received *</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="input"
                        placeholder="e.g. 100"
                        value={purchaseForm.materialQuantity}
                        onChange={(e) => {
                          const qty = e.target.value;
                          const isRent = purchaseForm.isRental || purchaseForm.category === 'Rental';
                          const days = isRent ? calcRentalDays(purchaseForm.acquiredDate, purchaseForm.returnDate) : 1;
                          const unitCost = isRent ? (purchaseForm.perDayRental || purchaseForm.materialUnitCost) : purchaseForm.materialUnitCost;
                          const amount = qty && unitCost ? (Number(qty) * Number(unitCost) * days).toFixed(2) : purchaseForm.amount;
                          setPurchaseForm({ ...purchaseForm, materialQuantity: qty, amount: amount || purchaseForm.amount });
                        }}
                        required
                      />
                    </div>

                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px' }}>
                        {(purchaseForm.isRental || purchaseForm.category === 'Rental') ? 'Per Day Rate (₹/day)' : 'Unit Rate (₹/unit)'}
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="input"
                        placeholder="e.g. 380"
                        value={(purchaseForm.isRental || purchaseForm.category === 'Rental') ? (purchaseForm.perDayRental || purchaseForm.materialUnitCost) : purchaseForm.materialUnitCost}
                        onChange={(e) => {
                          const rate = e.target.value;
                          const isRent = purchaseForm.isRental || purchaseForm.category === 'Rental';
                          const days = isRent ? calcRentalDays(purchaseForm.acquiredDate, purchaseForm.returnDate) : 1;
                          const qty = purchaseForm.materialQuantity || (isRent ? 1 : '');
                          const amount = qty && rate ? (Number(qty) * Number(rate) * days).toFixed(2) : purchaseForm.amount;
                          setPurchaseForm({
                            ...purchaseForm,
                            materialUnitCost: rate,
                            ...(isRent ? { perDayRental: rate } : {}),
                            amount: amount || purchaseForm.amount
                          });
                        }}
                      />
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          <div className="form-group">
            <label>Total Invoice Amount (₹) *</label>
            <input
              type="number"
              min="0"
              step="any"
              className="input"
              placeholder="e.g. 38000"
              value={purchaseForm.amount}
              onChange={(e) => {
                const amt = e.target.value;
                const qty = purchaseForm.materialQuantity;
                const unitRate = amt && qty && Number(qty) > 0 ? (Number(amt) / Number(qty)).toFixed(2) : purchaseForm.materialUnitCost;
                setPurchaseForm({ ...purchaseForm, amount: amt, materialUnitCost: unitRate });
              }}
              required
            />
          </div>

          {(() => {
            const OPTIONAL_INVOICE_PURCHASE = ['labour', 'contract_labour', 'Labour / Contractor Charges', 'Subcontractor & Services', 'tools_rental', 'rental', 'Rental', 'travel', 'Travel expenses', 'accommodation', 'Accommodation expenses', 'transportation', 'Transportation charges'];
            const isInvoiceOptional = OPTIONAL_INVOICE_PURCHASE.includes(purchaseForm.category) || Boolean(purchaseForm.selectedWorkerId || purchaseForm.isNewWorker);
            return (
              <div className="form-group">
                <label>Invoice File / Receipt Photo {isInvoiceOptional ? '(Optional)' : '(REQUIRED) *'}</label>
                <input
                  type="file"
                  className="input"
                  accept="image/*,application/pdf"
                  onChange={(e) => setPurchaseFile(e.target.files?.[0] || null)}
                  required={!isInvoiceOptional}
                />
                {purchaseFile && (
                  <div style={{ fontSize: '12px', color: '#16A34A', marginTop: '4px' }}>
                    ✓ Selected file: <strong>{purchaseFile.name}</strong> ({(purchaseFile.size / 1024).toFixed(1)} KB)
                  </div>
                )}
              </div>
            );
          })()}
        </form>
      </Modal>

      {/* Add Petty Cash Expense */}
      <Modal
        isOpen={isExpenseModalOpen}
        onClose={() => { setIsExpenseModalOpen(false); setExpenseTargetDate(''); }}
        title={expenseTargetDate ? `Add Petty Cash Expense — ${dayjs(expenseTargetDate).format('DD MMM YYYY')}` : 'Add Petty Cash Expense'}
        footer={<Button onClick={handleAddExpense} isLoading={isSubmittingExpense} loadingText="Recording Expense...">Record Expense</Button>}
      >
        <form onSubmit={handleAddExpense} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          {expenseTargetDate && (
            <div style={{
              backgroundColor: '#F0FDF4',
              border: '1px solid #86EFAC',
              borderRadius: '8px',
              padding: '8px 12px',
              fontSize: '12px',
              color: '#166534',
              fontWeight: 600,
            }}>
              Recording past-date expense into <strong>{dayjs(expenseTargetDate).format('DD MMM YYYY')}</strong> (Admin approved window).
            </div>
          )}
          <div className="form-group">
            <label>Pay From Petty Cash Balance *</label>
            <select
              className="input"
              value={expenseForm.sourceProjectId || projectId}
              onChange={(e) => setExpenseForm({ ...expenseForm, sourceProjectId: e.target.value })}
            >
              {(availablePettyCashBalances.length > 0
                ? availablePettyCashBalances
                : [{
                    _id: projectId,
                    name: project?.name || 'Current Project',
                    currentBalance: pettyCash?.currentBalance || 0,
                    isClosed: Boolean(pettyCash?.isClosed),
                    isCurrentProject: true,
                  }]
              ).map((p) => (
                <option key={p._id} value={p._id} disabled={p.isClosed}>
                  ₹{(p.currentBalance || 0).toLocaleString('en-IN')} — {p.name}
                  {p.isCurrentProject ? ' (This Site)' : ''}
                  {p.isClosed ? ' (Closed)' : ''}
                </option>
              ))}
            </select>
            {expenseForm.sourceProjectId && String(expenseForm.sourceProjectId) !== String(projectId) && (
              <div style={{
                marginTop: '6px',
                fontSize: '12px',
                color: '#1D4ED8',
                backgroundColor: '#EFF6FF',
                border: '1px solid #BFDBFE',
                borderRadius: '8px',
                padding: '6px 10px',
              }}>
                Expense will be recorded under <strong>{project?.name}</strong> and deducted from the selected site&apos;s petty cash balance.
              </div>
            )}
          </div>
          <div className="form-group">
            <label>Category *</label>
            <select
              className="input"
              value={expenseForm.category}
              onChange={(e) => {
                const cat = e.target.value;
                if ((cat === 'material' || cat === 'tools_rental') && !materials) {
                  loadMaterials();
                }
                if (cat === 'labour' && workersList.length === 0) {
                  loadProjectWorkers();
                }
                setExpenseForm({
                  ...expenseForm,
                  category: cat,
                  isMaterialPurchase: false,
                  ...((cat !== 'material' && cat !== 'tools_rental')
                    ? { selectedItemId: '', isNewMaterial: false, materialName: '', materialQuantity: '', materialUnitCost: '', useRentalCalc: false, perDayRental: '', returnDate: '' }
                    : {}),
                  ...(cat !== 'labour'
                    ? { selectedWorkerId: '', isNewWorker: false, newWorkerName: '', newWorkerPhone: '', newWorkerSkill: 'General', newWorkerType: 'contractor', newWorkerDailyRate: '', newWorkerVendorName: '' }
                    : {})
                });
              }}
            >
              {UNIFIED_EXPENSE_CATEGORIES.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>

          {expenseForm.category === 'material' && (
            <div className="form-group">
              <label style={{ fontWeight: 600, fontSize: '12px', color: '#1E293B' }}>Material Trade / Sub-Division *</label>
              <select
                className="input"
                value={expenseForm.subDivision || 'General'}
                onChange={(e) => setExpenseForm({ ...expenseForm, subDivision: e.target.value })}
              >
                {MATERIAL_SUBDIVISIONS.map(trade => (
                  <option key={trade} value={trade}>{trade}</option>
                ))}
              </select>
            </div>
          )}

          {expenseForm.category === 'custom' && (
            <div className="form-group">
              <label>Custom Category Name *</label>
              <input className="input" value={expenseForm.customCategoryName} onChange={(e) => setExpenseForm({ ...expenseForm, customCategoryName: e.target.value })} required />
            </div>
          )}

          {expenseForm.category === 'labour' && (
            <div style={{
              backgroundColor: '#F0F9FF',
              border: '1px solid #BAE6FD',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#0369A1', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>Link to Project Worker / Contractor (Optional)</span>
                <span style={{ fontSize: '11px', backgroundColor: '#E0F2FE', color: '#0284C7', padding: '2px 8px', borderRadius: '12px' }}>
                  Aggregates in Labour Charge — Employee Total
                </span>
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Labour Trade / Sub-Category *</label>
                <select
                  className="input"
                  value={expenseForm.subDivision || 'General'}
                  onChange={(e) => {
                    const trade = e.target.value;
                    setExpenseForm({
                      ...expenseForm,
                      subDivision: trade,
                      ...(expenseForm.isNewWorker ? { newWorkerSkill: trade } : {})
                    });
                  }}
                >
                  {LABOUR_SUBDIVISIONS.map(trade => (
                    <option key={trade} value={trade}>{trade}</option>
                  ))}
                </select>
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Select Worker / Contractor or Create New</label>
                <select
                  className="input"
                  value={expenseForm.selectedWorkerId || (expenseForm.isNewWorker ? '__new_worker__' : '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__new_worker__') {
                      setExpenseForm({
                        ...expenseForm,
                        selectedWorkerId: '',
                        isNewWorker: true,
                        newWorkerName: '',
                        newWorkerPhone: '',
                        newWorkerSkill: expenseForm.subDivision || 'General',
                        newWorkerType: 'contractor',
                        newWorkerDailyRate: '',
                        newWorkerVendorName: ''
                      });
                    } else if (val === '') {
                      setExpenseForm({
                        ...expenseForm,
                        selectedWorkerId: '',
                        isNewWorker: false
                      });
                    } else {
                      const w = (workersList || []).find(item => item._id === val);
                      const matchedTrade = LABOUR_SUBDIVISIONS.find(t => w?.skill && t.toLowerCase() === w.skill.toLowerCase()) || expenseForm.subDivision || 'General';
                      setExpenseForm({
                        ...expenseForm,
                        selectedWorkerId: val,
                        subDivision: matchedTrade,
                        isNewWorker: false,
                        description: expenseForm.description || (w ? `Labour payment: ${w.name}${w.skill ? ` (${w.skill})` : ''}` : '')
                      });
                    }
                  }}
                >
                  <option value="">— Optional: Select existing project worker / contractor —</option>
                  {(workersList || []).map(w => (
                    <option key={w._id} value={w._id}>
                      {w.name} ({w.skill || 'General'} • {(w.workerType || 'daily_wage').replace('_', ' ')}{w.vendorName ? ` • ${w.vendorName}` : ''})
                    </option>
                  ))}
                  <option value="__new_worker__">+ Create New Worker / Contractor & Link</option>
                </select>
              </div>

              {expenseForm.isNewWorker && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', backgroundColor: '#FFFFFF', padding: '10px', borderRadius: '6px', border: '1px solid #BAE6FD' }}>
                  <div className="responsive-grid-2col" style={{ gap: '8px' }}>
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Worker / Contractor Name *</label>
                      <input
                        className="input"
                        placeholder="e.g. Dinu and team / Sarfraz"
                        value={expenseForm.newWorkerName}
                        onChange={(e) => setExpenseForm({ ...expenseForm, newWorkerName: e.target.value })}
                        required
                      />
                    </div>
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Skill / Trade *</label>
                      <select
                        className="input"
                        value={expenseForm.newWorkerSkill || expenseForm.subDivision || 'General'}
                        onChange={(e) => setExpenseForm({ ...expenseForm, newWorkerSkill: e.target.value, subDivision: e.target.value })}
                      >
                        {LABOUR_SUBDIVISIONS.map(trade => (
                          <option key={trade} value={trade}>{trade}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="responsive-grid-3col" style={{ gap: '8px' }}>
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Worker Type</label>
                      <select
                        className="input"
                        value={expenseForm.newWorkerType}
                        onChange={(e) => setExpenseForm({ ...expenseForm, newWorkerType: e.target.value })}
                      >
                        <option value="contractor">Contractor / Contract Team</option>
                        <option value="daily_wage">Daily Wage Worker</option>
                        <option value="vendor_supplied">Vendor Supplied</option>
                      </select>
                    </div>
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Phone Number (Optional)</label>
                      <input
                        className="input"
                        placeholder="10-digit phone"
                        value={expenseForm.newWorkerPhone}
                        onChange={(e) => setExpenseForm({ ...expenseForm, newWorkerPhone: e.target.value })}
                      />
                    </div>
                    <div className="form-group">
                      <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Daily Rate (₹, 0 for Contract)</label>
                      <input
                        type="number"
                        min="0"
                        className="input"
                        placeholder="0"
                        value={expenseForm.newWorkerDailyRate}
                        onChange={(e) => setExpenseForm({ ...expenseForm, newWorkerDailyRate: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '12px', color: '#0C4A6E' }}>Contractor / Duty Note (Optional)</label>
                    <input
                      className="input"
                      placeholder="e.g. Dinu and team, sarfraz-6duty, local team(contract)"
                      value={expenseForm.newWorkerVendorName}
                      onChange={(e) => setExpenseForm({ ...expenseForm, newWorkerVendorName: e.target.value })}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="form-group">
            <label>Description / Purpose</label>
            <input
              className="input"
              placeholder={expenseForm.category === 'tools_rental' ? 'e.g. Paid rental for drilling machine / scaffolding' : 'e.g. Bought emergency binding wire from local hardware'}
              value={expenseForm.description}
              onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
            />
          </div>

          {expenseForm.category === 'tools_rental' && (
            <div style={{
              backgroundColor: '#F5F3FF',
              border: '1px solid #DDD6FE',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}>
              <div style={{ fontSize: '13px', fontWeight: 700, color: '#5B21B6', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span>🏷️ Rental Paid — Select Material / Tool from Inventory</span>
                <span style={{ fontSize: '11px', backgroundColor: '#EDE9FE', color: '#6D28D9', padding: '2px 8px', borderRadius: '12px' }}>
                  Updates Material List & Petty Cash
                </span>
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, fontSize: '12px', color: '#4C1D95' }}>Select Material / Tool from Inventory *</label>
                <select
                  className="input"
                  value={expenseForm.selectedItemId || (expenseForm.isNewMaterial ? '__new__' : '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__new__') {
                      setExpenseForm({
                        ...expenseForm,
                        selectedItemId: '',
                        isNewMaterial: true,
                        materialName: '',
                        materialUnit: 'Units',
                        materialQuantity: '1'
                      });
                    } else if (val === '') {
                      setExpenseForm({
                        ...expenseForm,
                        selectedItemId: '',
                        isNewMaterial: false,
                        materialName: '',
                        materialUnit: 'Units',
                        materialQuantity: ''
                      });
                    } else {
                      const item = (materials?.items || []).find(i => i._id === val);
                      const itemQty = item?.balance > 0 ? String(item.balance) : '1';
                      const itemPerDay = item?.perDayRental ? String(item.perDayRental) : (item?.unitCost ? String(item.unitCost) : '');
                      const itemAcq = item?.acquiredDate ? dayjs(item.acquiredDate).format('YYYY-MM-DD') : expenseForm.acquiredDate;
                      const itemRet = item?.returnDate ? dayjs(item.returnDate).format('YYYY-MM-DD') : expenseForm.returnDate;
                      const hasDatesAndRate = Boolean(itemPerDay && item?.acquiredDate && item?.returnDate);
                      const days = calcRentalDays(itemAcq, itemRet);
                      const autoAmt = (expenseForm.useRentalCalc || hasDatesAndRate) && Number(itemPerDay) > 0
                        ? (Number(itemQty) * Number(itemPerDay) * days).toFixed(2)
                        : expenseForm.amount;
                      setExpenseForm({
                        ...expenseForm,
                        selectedItemId: val,
                        isNewMaterial: false,
                        materialName: item?.itemName || '',
                        materialUnit: item?.unit || 'Units',
                        materialQuantity: itemQty,
                        perDayRental: itemPerDay,
                        acquiredDate: itemAcq,
                        returnDate: itemRet,
                        useRentalCalc: expenseForm.useRentalCalc || hasDatesAndRate,
                        amount: autoAmt,
                        description: expenseForm.description || (item?.itemName ? `Rental paid for ${item.itemName}` : '')
                      });
                    }
                  }}
                >
                  <option value="">— Select material / tool from inventory —</option>
                  {(materials?.items || []).map(item => (
                    <option key={item._id} value={item._id}>
                      {item.isRental ? '[RENTAL] ' : ''}{item.itemName} (Stock: {item.balance ?? 0} {item.unit || ''}{item.perDayRental > 0 ? ` • ₹${item.perDayRental}/day` : ''})
                    </option>
                  ))}
                  <option value="__new__">+ Register New Rental Material / Tool</option>
                </select>
              </div>

              {expenseForm.isNewMaterial && (
                <div className="responsive-grid-2col" style={{ gap: '8px' }}>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '12px', color: '#4C1D95' }}>New Rental Item Name *</label>
                    <input
                      className="input"
                      placeholder="e.g. Drilling Machine / Scaffolding"
                      value={expenseForm.materialName}
                      onChange={(e) => setExpenseForm({ ...expenseForm, materialName: e.target.value })}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '12px', color: '#4C1D95' }}>Unit & Quantity</label>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        className="input"
                        placeholder="Qty"
                        value={expenseForm.materialQuantity}
                        onChange={(e) => setExpenseForm({ ...expenseForm, materialQuantity: e.target.value })}
                      />
                      <select
                        className="input"
                        value={expenseForm.materialUnit || 'Units'}
                        onChange={(e) => setExpenseForm({ ...expenseForm, materialUnit: e.target.value })}
                      >
                        <option value="Units">Units / Nos</option>
                        <option value="Pieces">Pieces</option>
                        <option value="Bags">Bags</option>
                        <option value="Sq.Ft">Sq.Ft</option>
                        <option value="Meters">Meters</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* Optional Per-Day Rental Calculation Toggle */}
              <label style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                fontSize: '12px',
                fontWeight: 600,
                color: '#5B21B6',
                backgroundColor: '#EDE9FE',
                border: '1px solid #C4B5FD',
                padding: '8px 10px',
                borderRadius: '6px',
                cursor: 'pointer'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(expenseForm.useRentalCalc)}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      const days = calcRentalDays(expenseForm.acquiredDate, expenseForm.returnDate);
                      const qty = Number(expenseForm.materialQuantity) || 1;
                      const rate = Number(expenseForm.perDayRental) || 0;
                      const nextAmt = checked && rate > 0 ? (qty * rate * days).toFixed(2) : expenseForm.amount;
                      setExpenseForm({ ...expenseForm, useRentalCalc: checked, amount: nextAmt });
                    }}
                  />
                  <span>Calculate by Per-Day Rate & Acquired/Return Dates (Optional)</span>
                </div>
                <span style={{ fontSize: '10px', padding: '2px 6px', borderRadius: '10px', backgroundColor: expenseForm.useRentalCalc ? '#C4B5FD' : '#E2E8F0', color: expenseForm.useRentalCalc ? '#4C1D95' : '#475569' }}>
                  {expenseForm.useRentalCalc ? 'Auto-Calculated' : 'Flat Amount (Opted Out)'}
                </span>
              </label>

              {expenseForm.useRentalCalc && (
                <div className="responsive-grid-3col" style={{ gap: '8px' }}>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '11px', color: '#5B21B6' }}>Per Day Rate (₹/day)</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className="input"
                      placeholder="e.g. 300"
                      value={expenseForm.perDayRental}
                      onChange={(e) => {
                        const rate = e.target.value;
                        const days = calcRentalDays(expenseForm.acquiredDate, expenseForm.returnDate);
                        const qty = Number(expenseForm.materialQuantity) || 1;
                        const amt = rate ? (qty * Number(rate) * days).toFixed(2) : expenseForm.amount;
                        setExpenseForm({ ...expenseForm, perDayRental: rate, amount: amt });
                      }}
                    />
                  </div>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '11px', color: '#5B21B6' }}>Acquired Date</label>
                    <input
                      type="date"
                      className="input"
                      value={expenseForm.acquiredDate}
                      onChange={(e) => {
                        const acq = e.target.value;
                        const days = calcRentalDays(acq, expenseForm.returnDate);
                        const qty = Number(expenseForm.materialQuantity) || 1;
                        const rate = Number(expenseForm.perDayRental) || 0;
                        const amt = rate > 0 ? (qty * rate * days).toFixed(2) : expenseForm.amount;
                        setExpenseForm({ ...expenseForm, acquiredDate: acq, amount: amt });
                      }}
                    />
                  </div>
                  <div className="form-group">
                    <label style={{ fontWeight: 600, fontSize: '11px', color: '#5B21B6' }}>Return Date</label>
                    <input
                      type="date"
                      className="input"
                      value={expenseForm.returnDate}
                      onChange={(e) => {
                        const ret = e.target.value;
                        const days = calcRentalDays(expenseForm.acquiredDate, ret);
                        const qty = Number(expenseForm.materialQuantity) || 1;
                        const rate = Number(expenseForm.perDayRental) || 0;
                        const amt = rate > 0 ? (qty * rate * days).toFixed(2) : expenseForm.amount;
                        setExpenseForm({ ...expenseForm, returnDate: ret, amount: amt });
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {expenseForm.category === 'material' && (
            <label style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              fontSize: '13px',
              fontWeight: 600,
              color: expenseForm.isMaterialPurchase ? '#92400E' : '#475569',
              backgroundColor: expenseForm.isMaterialPurchase ? '#FEF3C7' : '#F8FAFC',
              border: expenseForm.isMaterialPurchase ? '1px solid #FCD34D' : '1px solid #E2E8F0',
              padding: '10px 12px',
              borderRadius: '8px',
              cursor: 'pointer'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={Boolean(expenseForm.isMaterialPurchase)}
                  onChange={(e) => setExpenseForm({ ...expenseForm, isMaterialPurchase: e.target.checked })}
                />
                <span> Track in Material Inventory (Petty Cash Sourced)</span>
              </div>
              <span style={{
                fontSize: '11px',
                padding: '2px 8px',
                borderRadius: '12px',
                backgroundColor: expenseForm.isMaterialPurchase ? '#FDE68A' : '#E2E8F0',
                color: expenseForm.isMaterialPurchase ? '#92400E' : '#64748B'
              }}>
                {expenseForm.isMaterialPurchase ? 'Tracked in Materials' : 'Expenses Only'}
              </span>
            </label>
          )}

          {expenseForm.category === 'material' && expenseForm.isMaterialPurchase && (
            <div style={{
              backgroundColor: '#FEF3C7',
              border: '1px solid #FCD34D',
              borderRadius: '8px',
              padding: '12px',
              display: 'flex',
              flexDirection: 'column',
              gap: '10px'
            }}>

              {/* ── Material Selector ── */}
              <div className="form-group">
                <label style={{ fontWeight: 600, fontSize: '12px' }}>Material Item *</label>
                <select
                  className="input"
                  value={expenseForm.selectedItemId || (expenseForm.isNewMaterial ? '__new__' : '')}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val === '__new__') {
                      setExpenseForm({ ...expenseForm, selectedItemId: '', isNewMaterial: true, materialName: '', materialUnit: 'Bags' });
                    } else if (val === '') {
                      setExpenseForm({ ...expenseForm, selectedItemId: '', isNewMaterial: false, materialName: '', materialUnit: 'Bags' });
                    } else {
                      const item = (materials?.items || []).find(i => i._id === val);
                      setExpenseForm({
                        ...expenseForm,
                        selectedItemId: val,
                        isNewMaterial: false,
                        materialName: item?.itemName || '',
                        materialUnit: item?.unit || 'Bags',
                        subDivision: item?.subDivision || expenseForm.subDivision || 'General'
                      });
                    }
                  }}
                >
                  <option value="">— Select existing item to restock —</option>
                  {(materials?.items || []).map(item => (
                    <option key={item._id} value={item._id}>
                      {item.itemName} [{item.subDivision || 'General'}] (Balance: {item.balance ?? 0} {item.unit || ''})
                    </option>
                  ))}
                  <option value="__new__">+ Register New Material Item</option>
                </select>
              </div>

              <div className="form-group">
                <label style={{ fontWeight: 600, fontSize: '12px' }}>Material Trade / Sub-Division *</label>
                <select
                  className="input"
                  value={expenseForm.subDivision || 'General'}
                  onChange={(e) => setExpenseForm({ ...expenseForm, subDivision: e.target.value })}
                >
                  {MATERIAL_SUBDIVISIONS.map(trade => (
                    <option key={trade} value={trade}>{trade}</option>
                  ))}
                </select>
              </div>

              {/* Restock info banner */}
              {expenseForm.selectedItemId && (() => {
                const sel = (materials?.items || []).find(i => i._id === expenseForm.selectedItemId);
                return sel ? (
                  <div style={{ padding: '8px 12px', backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '6px', fontSize: '12px', color: '#1D4ED8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    ℹ️ <span>Restocking <strong>{sel.itemName}</strong> — Current stock: <strong>{sel.balance ?? 0} {sel.unit || ''}</strong>. This quantity will be added to the existing balance.</span>
                  </div>
                ) : null;
              })()}

              {/* New material name input + duplicate warning */}
              {expenseForm.isNewMaterial && (
                <div className="form-group">
                  <label style={{ fontWeight: 600, fontSize: '12px' }}>New Material Name *</label>
                  <input
                    className="input"
                    placeholder="e.g. Binding Wire / PVC Pipes / Sand"
                    value={expenseForm.materialName}
                    onChange={(e) => setExpenseForm({ ...expenseForm, materialName: e.target.value })}
                    required
                  />
                  {expenseForm.materialName?.trim() && (materials?.items || []).some(
                    i => i.itemName.toLowerCase() === expenseForm.materialName.trim().toLowerCase()
                  ) && (
                      <div style={{ marginTop: '4px', padding: '6px 10px', backgroundColor: '#FEF3C7', border: '1px solid #FCD34D', borderRadius: '4px', fontSize: '11px', color: '#92400E' }}>
                        ⚠️ <strong>"{expenseForm.materialName}"</strong> already exists in site inventory. Select it from the dropdown above to merge stock, or use a distinct name.
                      </div>
                    )}
                </div>
              )}

              <div className="responsive-grid-3col" style={{ gap: '8px' }}>
                <div className="form-group">
                  <label style={{ fontWeight: 600, fontSize: '12px' }}>Unit</label>
                  <select
                    className="input"
                    value={expenseForm.materialUnit}
                    disabled={!!expenseForm.selectedItemId}
                    onChange={(e) => setExpenseForm({ ...expenseForm, materialUnit: e.target.value })}
                    style={expenseForm.selectedItemId ? { backgroundColor: '#F1F5F9', color: '#64748B', cursor: 'not-allowed' } : {}}
                  >
                    <option value="Bags">Bags</option>
                    <option value="Kg">Kg</option>
                    <option value="Tons">Tons</option>
                    <option value="Pieces">Pieces / Nos</option>
                    <option value="Liters">Liters</option>
                    <option value="Sq.Ft">Sq.Ft</option>
                    <option value="Brass">Brass</option>
                    <option value="Trips">Trips / Loads</option>
                    <option value="Meters">Meters</option>
                    <option value="Units">Units / Boxes</option>
                  </select>
                </div>

                <div className="form-group">
                  <label style={{ fontWeight: 600, fontSize: '12px' }}>Qty Received *</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="input"
                    placeholder="e.g. 5"
                    value={expenseForm.materialQuantity}
                    onChange={(e) => {
                      const qty = e.target.value;
                      const unitCost = expenseForm.materialUnitCost;
                      const amount = qty && unitCost ? (Number(qty) * Number(unitCost)).toFixed(2) : expenseForm.amount;
                      setExpenseForm({ ...expenseForm, materialQuantity: qty, amount: amount || expenseForm.amount });
                    }}
                    required
                  />
                </div>

                <div className="form-group">
                  <label style={{ fontWeight: 600, fontSize: '12px' }}>Unit Rate (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="input"
                    placeholder="e.g. 150"
                    value={expenseForm.materialUnitCost}
                    onChange={(e) => {
                      const rate = e.target.value;
                      const qty = expenseForm.materialQuantity;
                      const amount = qty && rate ? (Number(qty) * Number(rate)).toFixed(2) : expenseForm.amount;
                      setExpenseForm({ ...expenseForm, materialUnitCost: rate, amount: amount || expenseForm.amount });
                    }}
                  />
                </div>
              </div>
            </div>
          )}

          <div className="form-group">
            <label>Amount (₹) *</label>
            <input
              type="number"
              min="0"
              step="any"
              className="input"
              value={expenseForm.amount}
              onChange={(e) => {
                const amt = e.target.value;
                const qty = expenseForm.materialQuantity;
                const unitRate = amt && qty && Number(qty) > 0 ? (Number(amt) / Number(qty)).toFixed(2) : expenseForm.materialUnitCost;
                setExpenseForm({ ...expenseForm, amount: amt, materialUnitCost: unitRate });
              }}
              required
            />
          </div>

          {(() => {
            const OPTIONAL_RECEIPT_PETTY_CASH = ['labour', 'tools_rental', 'travel', 'accommodation', 'transportation'];
            const isReceiptOptional = OPTIONAL_RECEIPT_PETTY_CASH.includes(expenseForm.category);
            return (
              <div className="form-group">
                <label>Receipt Photo / File {isReceiptOptional ? '(Optional)' : '(MANDATORY) *'}</label>
                <input
                  type="file"
                  className="input"
                  accept="image/*,application/pdf"
                  onChange={(e) => setExpenseFile(e.target.files?.[0] || null)}
                  required={!isReceiptOptional}
                />
                {expenseFile && (
                  <div style={{ fontSize: '12px', color: '#16A34A', marginTop: '4px' }}>
                    ✓ Selected file: <strong>{expenseFile.name}</strong> ({(expenseFile.size / 1024).toFixed(1)} KB)
                  </div>
                )}
              </div>
            );
          })()}
        </form>
      </Modal>

      {/* Refill Cash Request Modal */}
      <Modal isOpen={isRefillModalOpen} onClose={() => setIsRefillModalOpen(false)} title="Request Cash Refill (Insufficient Funds)" footer={<Button onClick={handleRequestRefill} isLoading={isSubmittingRefill} loadingText="Submitting...">Submit Refill Request</Button>}>
        <form onSubmit={handleRequestRefill} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{ padding: '10px', backgroundColor: '#FFFBEB', borderRadius: '4px', border: '1px solid #FCD34D', color: '#92400E', fontSize: '13px' }}>
            Current balance is insufficient for this expense. Please submit a refill request to Admin/Accounts.
          </div>
          <div className="form-group">
            <label>Requested Refill Amount (₹) *</label>
            <input type="number" className="input" value={refillForm.requestedAmount} onChange={(e) => setRefillForm({ ...refillForm, requestedAmount: e.target.value })} required />
          </div>
          <div className="form-group">
            <label>Reason for Refill</label>
            <textarea className="input" rows="2" value={refillForm.reason} onChange={(e) => setRefillForm({ ...refillForm, reason: e.target.value })} placeholder="e.g. Fuel and tool purchases needed" />
          </div>
        </form>
      </Modal>

      {/* Set Opening Balance Modal */}
      <Modal isOpen={isOpeningModalOpen} onClose={() => setIsOpeningModalOpen(false)} title="Set Initial Opening Balance" footer={<Button onClick={handleSetOpeningBalance} isLoading={isSettingOpeningBalance} loadingText="Saving...">Save Balance</Button>}>
        <div className="form-group">
          <label>Opening Balance Amount (₹) *</label>
          <input type="number" className="input" value={openingBalanceForm} onChange={(e) => setOpeningBalanceForm(e.target.value)} placeholder="50000" />
        </div>
      </Modal>

      {/* Refill Petty Cash Modal (Admin / Accounts direct refill) */}
      <Modal
        isOpen={isDirectRefillModalOpen}
        onClose={() => setIsDirectRefillModalOpen(false)}
        title="Refill Petty Cash"
        footer={(
          <Button
            onClick={handleDirectRefill}
            isLoading={isSubmittingDirectRefill}
            loadingText="Adding Refill..."
          >
            Add Refill
          </Button>
        )}
      >
        <form onSubmit={handleDirectRefill} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{ backgroundColor: '#F0FDF4', border: '1px solid #BBF7D0', padding: '10px 14px', borderRadius: '8px', fontSize: '13px', color: '#166534' }}>
            Current Balance: <strong>₹{(pettyCash?.currentBalance || 0).toLocaleString('en-IN')}</strong>
          </div>
          <div className="form-group">
            <label>Refill Amount (₹) *</label>
            <input
              type="number"
              className="input"
              value={directRefillForm.amount}
              onChange={(e) => setDirectRefillForm({ ...directRefillForm, amount: e.target.value })}
              placeholder="e.g. 25000"
              required
            />
          </div>
          <div className="form-group">
            <label>Notes / Reference (Optional)</label>
            <textarea
              className="input"
              rows="2"
              value={directRefillForm.reason}
              onChange={(e) => setDirectRefillForm({ ...directRefillForm, reason: e.target.value })}
              placeholder="e.g. Bank transfer, cheque #, or routine replenishment"
            />
          </div>
        </form>
      </Modal>

      {/* Add Material Modal */}
      <Modal isOpen={isMaterialModalOpen} onClose={() => setIsMaterialModalOpen(false)} title="Add Site Stock Material Item" footer={<Button onClick={handleAddMaterial} isLoading={isSubmittingMaterial} loadingText="Adding Material...">Add Material Item</Button>}>
        <form onSubmit={handleAddMaterial} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div className="form-group">
            <label>Acquisition Source / Origin *</label>
            <select
              className="input"
              value={materialForm.source || 'site_stock'}
              onChange={(e) => {
                const src = e.target.value;
                const isRent = src === 'rental';
                const days = isRent ? calcRentalDays(materialForm.acquiredDate, materialForm.returnDate) : 1;
                const qty = Number(materialForm.quantity) || 0;
                const rate = Number(isRent ? (materialForm.perDayRental || materialForm.unitCost) : materialForm.unitCost) || 0;
                const total = qty > 0 && rate > 0 ? (qty * rate * days).toFixed(2) : materialForm.totalValue;
                setMaterialForm({
                  ...materialForm,
                  source: src,
                  totalValue: total
                });
              }}
            >
              <option value="site_stock">Site Stock / General Site Entry</option>
              <option value="direct_purchase">Direct Purchase (Direct invoice — No Petty Cash deduction)</option>
              <option value="rental">Rental (Per-Day Tool / Material Rental)</option>
            </select>
          </div>

          {/* ── Material Selector ── */}
          <div className="form-group">
            <label>Material Item *</label>
            <select
              className="input"
              value={materialForm.selectedItemId || (materialForm.isNewMaterial ? '__new__' : '')}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '__new__') {
                  setMaterialForm({ ...materialForm, selectedItemId: '', isNewMaterial: true, itemName: '', unit: 'Bags' });
                } else if (val === '') {
                  setMaterialForm({ ...materialForm, selectedItemId: '', isNewMaterial: false, itemName: '', unit: 'Bags' });
                } else {
                  const item = (materials?.items || []).find(i => i._id === val);
                  setMaterialForm({
                    ...materialForm,
                    selectedItemId: val,
                    isNewMaterial: false,
                    itemName: item?.itemName || '',
                    unit: item?.unit || 'Bags',
                    subDivision: item?.subDivision || materialForm.subDivision || 'General'
                  });
                }
              }}
            >
              <option value="">— Select existing item to restock —</option>
              {(materials?.items || []).map(item => (
                <option key={item._id} value={item._id}>
                  {item.itemName} [{item.subDivision || 'General'}] (Balance: {item.balance ?? 0} {item.unit || ''})
                </option>
              ))}
              <option value="__new__">+ Register New Material Item</option>
            </select>
          </div>

          <div className="form-group">
            <label>Trade / Sub-Division *</label>
            <select
              className="input"
              value={materialForm.subDivision || 'General'}
              onChange={(e) => setMaterialForm({ ...materialForm, subDivision: e.target.value })}
            >
              {MATERIAL_SUBDIVISIONS.map(trade => (
                <option key={trade} value={trade}>{trade}</option>
              ))}
            </select>
          </div>

          {/* Restock info banner */}
          {materialForm.selectedItemId && (() => {
            const sel = (materials?.items || []).find(i => i._id === materialForm.selectedItemId);
            return sel ? (
              <div style={{ padding: '8px 12px', backgroundColor: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '6px', fontSize: '12px', color: '#1D4ED8', display: 'flex', alignItems: 'center', gap: '8px' }}>
                ℹ️ <span>Restocking <strong>{sel.itemName}</strong> — Current stock: <strong>{sel.balance ?? 0} {sel.unit || ''}</strong>. This quantity will be added to the existing balance.</span>
              </div>
            ) : null;
          })()}

          {/* New material name input + duplicate warning */}
          {materialForm.isNewMaterial && (
            <div className="form-group">
              <label>New Item Name *</label>
              <input
                className="input"
                placeholder="e.g. UltraTech Cement / 16mm TMT Steel"
                value={materialForm.itemName}
                onChange={(e) => setMaterialForm({ ...materialForm, itemName: e.target.value })}
                required
              />
              {materialForm.itemName?.trim() && (materials?.items || []).some(
                i => i.itemName.toLowerCase() === materialForm.itemName.trim().toLowerCase()
              ) && (
                  <div style={{ marginTop: '4px', padding: '6px 10px', backgroundColor: '#FEF3C7', border: '1px solid #FCD34D', borderRadius: '4px', fontSize: '11px', color: '#92400E' }}>
                    ⚠️ <strong>"{materialForm.itemName}"</strong> already exists in site inventory. Select it from the dropdown above to merge stock, or use a distinct name.
                  </div>
                )}
            </div>
          )}

          <div className="responsive-grid-2col" style={{ gap: '12px' }}>
            <div className="form-group">
              <label>Quantity *</label>
              <input
                type="number"
                min="0"
                step="any"
                className="input"
                placeholder="e.g. 50"
                value={materialForm.quantity}
                onChange={(e) => {
                  const qty = e.target.value;
                  const isRent = materialForm.source === 'rental';
                  const days = isRent ? calcRentalDays(materialForm.acquiredDate, materialForm.returnDate) : 1;
                  const rate = isRent ? (materialForm.perDayRental || materialForm.unitCost) : materialForm.unitCost;
                  const total = qty && rate ? (Number(qty) * Number(rate) * days).toFixed(2) : materialForm.totalValue;
                  setMaterialForm({ ...materialForm, quantity: qty, totalValue: total });
                }}
                required
              />
            </div>

            <div className="form-group">
              <label>Unit *</label>
              <select
                className="input"
                value={materialForm.unit}
                disabled={!!materialForm.selectedItemId}
                onChange={(e) => setMaterialForm({ ...materialForm, unit: e.target.value })}
                style={materialForm.selectedItemId ? { backgroundColor: '#F1F5F9', color: '#64748B', cursor: 'not-allowed' } : {}}
              >
                <option value="Bags">Bags</option>
                <option value="Tons">Tons</option>
                <option value="Kg">Kg</option>
                <option value="Liters">Liters</option>
                <option value="Sq.Ft">Sq.Ft</option>
                <option value="Pieces">Pieces / Nos</option>
                <option value="Brass">Brass</option>
                <option value="Trips">Trips / Loads</option>
                <option value="Meters">Meters</option>
                <option value="Units">Units / Boxes</option>
              </select>
            </div>
          </div>

          {materialForm.source === 'rental' && (
            <label style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '8px',
              fontSize: '13px',
              fontWeight: 600,
              color: '#5B21B6',
              backgroundColor: '#F5F3FF',
              border: '1px solid #DDD6FE',
              padding: '8px 12px',
              borderRadius: '6px',
              cursor: 'pointer'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <input
                  type="checkbox"
                  checked={Boolean(materialForm.useRentalCalc)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    const days = calcRentalDays(materialForm.acquiredDate, materialForm.returnDate);
                    const qty = Number(materialForm.quantity) || 1;
                    const rate = Number(materialForm.perDayRental || materialForm.unitCost) || 0;
                    const total = checked && rate > 0 ? (qty * rate * days).toFixed(2) : materialForm.totalValue;
                    setMaterialForm({ ...materialForm, useRentalCalc: checked, totalValue: total });
                  }}
                />
                <span>Calculate Rental by Per-Day Rate & Acquired/Return Dates (Optional)</span>
              </div>
              <span style={{ fontSize: '11px', padding: '2px 8px', borderRadius: '12px', backgroundColor: materialForm.useRentalCalc ? '#DDD6FE' : '#E2E8F0', color: materialForm.useRentalCalc ? '#5B21B6' : '#64748B' }}>
                {materialForm.useRentalCalc ? 'Auto Per-Day Calc' : 'Opted Out / Manual'}
              </span>
            </label>
          )}

          {materialForm.source === 'rental' && materialForm.useRentalCalc && (
            <div style={{ backgroundColor: '#F5F3FF', padding: '12px', borderRadius: '6px', border: '1px solid #DDD6FE', display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div className="responsive-grid-3col" style={{ gap: '10px' }}>
                <div className="form-group">
                  <label style={{ fontWeight: 600, fontSize: '12px', color: '#5B21B6' }}>Per Day Rental (₹/day)</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    className="input"
                    placeholder="e.g. 400"
                    value={materialForm.perDayRental || materialForm.unitCost}
                    onChange={(e) => {
                      const perDay = e.target.value;
                      const days = calcRentalDays(materialForm.acquiredDate, materialForm.returnDate);
                      const qty = Number(materialForm.quantity) || 1;
                      const total = perDay ? (qty * Number(perDay) * days).toFixed(2) : materialForm.totalValue;
                      setMaterialForm({
                        ...materialForm,
                        perDayRental: perDay,
                        unitCost: perDay,
                        totalValue: total
                      });
                    }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontWeight: 600, fontSize: '12px', color: '#5B21B6' }}>Acquired Date</label>
                  <input
                    type="date"
                    className="input"
                    value={materialForm.acquiredDate}
                    onChange={(e) => {
                      const acq = e.target.value;
                      const days = calcRentalDays(acq, materialForm.returnDate);
                      const qty = Number(materialForm.quantity) || 1;
                      const rate = Number(materialForm.perDayRental || materialForm.unitCost) || 0;
                      const total = rate > 0 ? (qty * rate * days).toFixed(2) : materialForm.totalValue;
                      setMaterialForm({ ...materialForm, acquiredDate: acq, date: acq, totalValue: total });
                    }}
                  />
                </div>
                <div className="form-group">
                  <label style={{ fontWeight: 600, fontSize: '12px', color: '#5B21B6' }}>Return Date</label>
                  <input
                    type="date"
                    className="input"
                    value={materialForm.returnDate}
                    onChange={(e) => {
                      const ret = e.target.value;
                      const days = calcRentalDays(materialForm.acquiredDate, ret);
                      const qty = Number(materialForm.quantity) || 1;
                      const rate = Number(materialForm.perDayRental || materialForm.unitCost) || 0;
                      const total = rate > 0 ? (qty * rate * days).toFixed(2) : materialForm.totalValue;
                      setMaterialForm({ ...materialForm, returnDate: ret, totalValue: total });
                    }}
                  />
                </div>
              </div>
              <div style={{ fontSize: '12px', color: '#5B21B6', display: 'flex', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#EDE9FE', padding: '6px 10px', borderRadius: '4px' }}>
                <span>
                  Rental Duration: <strong>{calcRentalDays(materialForm.acquiredDate, materialForm.returnDate)} day(s)</strong>
                  {materialForm.quantity ? ` × Qty ${materialForm.quantity}` : ' × Qty 1'}
                  {(materialForm.perDayRental || materialForm.unitCost) ? ` × ₹${materialForm.perDayRental || materialForm.unitCost}/day` : ''}
                </span>
                <strong>Auto Rental Total: ₹{Number(materialForm.totalValue || 0).toLocaleString('en-IN')}</strong>
              </div>
            </div>
          )}

          <div className="responsive-grid-2col" style={{ gap: '12px' }}>
            <div className="form-group">
              <label>{materialForm.source === 'rental' ? 'Per Day Cost (₹/day)' : 'Unit Cost (₹)'}</label>
              <input
                type="number"
                min="0"
                step="any"
                className="input"
                placeholder="e.g. 400"
                value={materialForm.source === 'rental' ? (materialForm.perDayRental || materialForm.unitCost) : materialForm.unitCost}
                onChange={(e) => {
                  const cost = e.target.value;
                  const isRent = materialForm.source === 'rental';
                  const days = isRent ? calcRentalDays(materialForm.acquiredDate, materialForm.returnDate) : 1;
                  const qty = materialForm.quantity;
                  const total = qty && cost ? (Number(qty) * Number(cost) * days).toFixed(2) : materialForm.totalValue;
                  setMaterialForm({
                    ...materialForm,
                    unitCost: cost,
                    ...(isRent ? { perDayRental: cost } : {}),
                    totalValue: total
                  });
                }}
              />
            </div>

            <div className="form-group">
              <label>{materialForm.source === 'rental' ? 'Total Rental Value (₹)' : 'Total Value (₹)'}</label>
              <input
                type="number"
                min="0"
                step="any"
                className="input"
                placeholder="e.g. 20000"
                value={materialForm.totalValue}
                onChange={(e) => setMaterialForm({ ...materialForm, totalValue: e.target.value })}
              />
            </div>
          </div>

          <div className="form-group">
            <label>Date Received</label>
            <input
              type="date"
              className="input"
              value={materialForm.date}
              onChange={(e) => setMaterialForm({ ...materialForm, date: e.target.value })}
            />
          </div>

          <div className="form-group">
            <label>Remarks / Supplier Note</label>
            <textarea
              className="input"
              rows="2"
              placeholder="e.g. Delivered on site by vendor, verified by supervisor"
              value={materialForm.remarks}
              onChange={(e) => setMaterialForm({ ...materialForm, remarks: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* Record Material Usage Modal */}
      <Modal
        isOpen={isUsageModalOpen}
        onClose={() => setIsUsageModalOpen(false)}
        title={`Record Usage — ${selectedUsageItem?.itemName || 'Material'}`}
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsUsageModalOpen(false)} disabled={isSubmittingUsage}>Cancel</Button>
            <Button variant="primary" onClick={handleSubmitMaterialUsage} isLoading={isSubmittingUsage} loadingText="Recording...">
              Record Usage
            </Button>
          </>
        }
      >
        <form onSubmit={handleSubmitMaterialUsage} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{
            padding: '12px 14px',
            backgroundColor: '#EFF6FF',
            border: '1px solid #BFDBFE',
            borderRadius: '6px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center'
          }}>
            <div>
              <div style={{ fontSize: '11px', color: '#1E40AF', fontWeight: 600, letterSpacing: '0.05em' }}>CURRENT STOCK BALANCE</div>
              <div style={{ fontSize: '18px', fontWeight: 700, color: '#1E3A8A', marginTop: '2px' }}>
                {selectedUsageItem?.balance} {selectedUsageItem?.unit || ''}
              </div>
            </div>
            <Badge variant="active">In Stock</Badge>
          </div>

          <div className="form-group">
            <label>Quantity Used ({selectedUsageItem?.unit || 'Units'}) *</label>
            <input
              type="number"
              step="any"
              min="0.01"
              max={selectedUsageItem?.balance || undefined}
              className="input"
              value={usageFormData.quantity}
              onChange={(e) => setUsageFormData({ ...usageFormData, quantity: e.target.value })}
              placeholder={`e.g. 5 ${selectedUsageItem?.unit || ''}`}
              required
              autoFocus
            />
          </div>

          <div className="form-group">
            <label>Usage Reason / Location *</label>
            <input
              className="input"
              value={usageFormData.reason}
              onChange={(e) => setUsageFormData({ ...usageFormData, reason: e.target.value })}
              placeholder="e.g. 1st floor brick masonry / plastering work"
              required
            />
          </div>

          <div className="form-group">
            <label>Date of Consumption</label>
            <input
              type="date"
              className="input"
              value={usageFormData.date}
              onChange={(e) => setUsageFormData({ ...usageFormData, date: e.target.value })}
            />
          </div>
        </form>
      </Modal>

      {/* Material Transaction History Modal */}
      <Modal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        title={`Inventory History — ${selectedHistoryItem?.itemName || 'Material'}`}
        footer={<Button variant="secondary" onClick={() => setIsHistoryModalOpen(false)}>Close</Button>}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '10px 14px',
            backgroundColor: '#F8FAFC',
            borderRadius: '6px',
            border: '1px solid var(--color-border)'
          }}>
            <div>
              <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>Item: </span>
              <strong>{selectedHistoryItem?.itemName}</strong> ({selectedHistoryItem?.unit || '—'})
            </div>
            <div>
              <span style={{ fontSize: '13px', color: 'var(--color-text-secondary)' }}>Current Balance: </span>
              <strong style={{ color: 'var(--color-brand)' }}>{selectedHistoryItem?.balance} {selectedHistoryItem?.unit || ''}</strong>
            </div>
          </div>

          <div style={{ maxHeight: '350px', overflowY: 'auto' }}>
            <table className="table" style={{ fontSize: '13px' }}>
              <thead>
                <tr>
                  <th>Date & Time</th>
                  <th>Type</th>
                  <th>Source</th>
                  <th>Quantity</th>
                  <th>Recorded By</th>
                  <th>Remarks / Reason</th>
                </tr>
              </thead>
              <tbody>
                {!selectedHistoryItem?.transactions || selectedHistoryItem.transactions.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ textAlign: 'center', color: '#94A3B8', padding: '20px' }}>
                      No transactions recorded yet.
                    </td>
                  </tr>
                ) : (
                  [...selectedHistoryItem.transactions].reverse().map((tx, idx) => (
                    <tr key={idx}>
                      <td>
                        <div>{dayjs(tx.date).format('DD MMM YYYY')}</div>
                        <div style={{ fontSize: '11px', color: '#64748B' }}>{dayjs(tx.createdAt || tx.date).format('hh:mm A')}</div>
                      </td>
                      <td>
                        <Badge variant={tx.type === 'purchase' || tx.type === 'receipt' || tx.type === 'received' ? 'completed' : (tx.type === 'usage' ? 'pending' : 'active')}>
                          {tx.type.toUpperCase()}
                        </Badge>
                      </td>
                      <td>
                        {tx.source ? (
                          <span
                            className="badge"
                            style={{
                              backgroundColor: tx.source === 'direct_purchase' ? '#EEF2FF' : (tx.source === 'petty_cash' ? '#FEF3C7' : '#F1F5F9'),
                              color: tx.source === 'direct_purchase' ? '#4338CA' : (tx.source === 'petty_cash' ? '#B45309' : '#475569'),
                              border: `1px solid ${tx.source === 'direct_purchase' ? '#C7D2FE' : (tx.source === 'petty_cash' ? '#FDE68A' : '#E2E8F0')}`,
                              fontWeight: 600,
                              fontSize: '10px'
                            }}
                          >
                            {tx.source === 'direct_purchase' ? 'DIRECT PURCHASE' : (tx.source === 'petty_cash' ? 'PETTY CASH' : 'SITE STOCK')}
                          </span>
                        ) : (
                          <span style={{ color: '#94A3B8' }}>—</span>
                        )}
                      </td>
                      <td style={{ fontWeight: 600, color: tx.quantity > 0 ? '#16A34A' : '#DC2626' }}>
                        {tx.quantity > 0 ? `+${tx.quantity}` : tx.quantity} {selectedHistoryItem.unit || ''}
                      </td>
                      <td>
                        <div style={{ fontWeight: 600, color: '#1E293B' }}>{tx.recordedBy?.name || 'Site Supervisor'}</div>
                        {tx.recordedBy?.role && <div style={{ fontSize: '11px', color: '#64748B' }}>{tx.recordedBy.role.replace('_', ' ')}</div>}
                      </td>
                      <td>{tx.remarks || tx.reason || '—'}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      {/* Edit Project Details Modal (Admin / Project Manager) */}
      <Modal
        isOpen={isEditProjectModalOpen}
        onClose={() => setIsEditProjectModalOpen(false)}
        title={`Edit Project Details — ${project?.name || ''}`}
        maxWidth="680px"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsEditProjectModalOpen(false)} disabled={isSavingProject}>
              Cancel
            </Button>
            <Button variant="primary" onClick={handleSaveProject} isLoading={isSavingProject} loadingText="Saving...">
              Save Changes
            </Button>
          </>
        }
      >
        <form onSubmit={handleSaveProject} style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600, fontSize: '12px' }}>Project Name *</label>
            <input
              className="input"
              value={editProjectForm.name}
              onChange={(e) => setEditProjectForm({ ...editProjectForm, name: e.target.value })}
              placeholder="e.g. Villa Renovation"
              required
            />
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="form-group">
              <label className="form-label" style={{ fontWeight: 600, fontSize: '12px' }}>Project Code *</label>
              <input
                className="input"
                value={editProjectForm.code}
                onChange={(e) => setEditProjectForm({ ...editProjectForm, code: e.target.value })}
                placeholder="HYGGE-001"
                required
              />
            </div>

            <div className="form-group">
              <label className="form-label" style={{ fontWeight: 600, fontSize: '12px' }}>Status</label>
              <select
                className="input"
                value={editProjectForm.status}
                onChange={(e) => setEditProjectForm({ ...editProjectForm, status: e.target.value })}
              >
                <option value="upcoming">Upcoming</option>
                <option value="ongoing">Ongoing</option>
                <option value="completed">Completed</option>
                <option value="on_hold">On Hold</option>
              </select>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="form-group">
              <label className="form-label" style={{ fontWeight: 600, fontSize: '12px' }}>Client Name</label>
              <input
                className="input"
                value={editProjectForm.clientName}
                onChange={(e) => setEditProjectForm({ ...editProjectForm, clientName: e.target.value })}
                placeholder="Client / Owner Name"
              />
            </div>

            <div className="form-group">
              <label className="form-label" style={{ fontWeight: 600, fontSize: '12px' }}>Site Location / City</label>
              <input
                className="input"
                value={editProjectForm.location}
                onChange={(e) => setEditProjectForm({ ...editProjectForm, location: e.target.value })}
                placeholder="City / Area"
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
            <div className="form-group">
              <label className="form-label" style={{ fontWeight: 600, fontSize: '12px' }}>Start Date</label>
              <input
                type="date"
                className="input"
                value={editProjectForm.startDate}
                onChange={(e) => setEditProjectForm({ ...editProjectForm, startDate: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label" style={{ fontWeight: 600, fontSize: '12px' }}>End Date</label>
              <input
                type="date"
                className="input"
                value={editProjectForm.endDate}
                onChange={(e) => setEditProjectForm({ ...editProjectForm, endDate: e.target.value })}
              />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>


            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label" style={{ fontWeight: 600, fontSize: '12px' }}>Site Supervisor(s)</label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: editProjectForm.assignedSupervisors?.length > 0 ? '8px' : '0' }}>
                {(editProjectForm.assignedSupervisors || []).map((id) => {
                  const staffList = assignableStaff?.siteSupervisors || assignableStaff?.supervisors || [];
                  const sup = staffList.find(s => s._id === id);
                  return (
                    <span key={id} style={{
                      display: 'inline-flex', alignItems: 'center', gap: '6px',
                      backgroundColor: '#EEF2FF', color: '#3730A3', padding: '4px 10px',
                      borderRadius: '16px', fontSize: '12px', fontWeight: 600, border: '1px solid #C7D2FE'
                    }}>
                      {sup?.name || id}
                      <button
                        type="button"
                        onClick={() => setEditProjectForm({
                          ...editProjectForm,
                          assignedSupervisors: editProjectForm.assignedSupervisors.filter(sId => sId !== id)
                        })}
                        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: '#4F46E5', display: 'flex' }}
                      >
                        <X size={14} />
                      </button>
                    </span>
                  );
                })}
              </div>
              <select
                className="input"
                value=""
                onChange={(e) => {
                  const val = e.target.value;
                  if (val && !editProjectForm.assignedSupervisors?.includes(val)) {
                    setEditProjectForm({
                      ...editProjectForm,
                      assignedSupervisors: [...(editProjectForm.assignedSupervisors || []), val]
                    });
                  }
                }}
              >
                <option value="">+ Add Site Supervisor...</option>
                {(assignableStaff?.siteSupervisors || assignableStaff?.supervisors || [])
                  .filter(s => !editProjectForm.assignedSupervisors?.includes(s._id))
                  .map((s) => (
                    <option key={s._id} value={s._id}>{s.name} ({s.email})</option>
                  ))}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 600, fontSize: '12px' }}>Project Remarks / Scope</label>
            <textarea
              className="input"
              rows={2}
              value={editProjectForm.remarks}
              onChange={(e) => setEditProjectForm({ ...editProjectForm, remarks: e.target.value })}
              placeholder="Key notes, scope of work, remarks..."
            />
          </div>

          {/* Site Coordinates & Geofence Picker */}
          <div style={{
            padding: '14px',
            backgroundColor: '#F8FAFC',
            borderRadius: '8px',
            border: '1px solid var(--color-border)',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontWeight: 600, fontSize: '13px', color: 'var(--color-text-primary)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <MapPin size={15} color="var(--color-brand)" /> Site Coordinates & Geofence
              </span>
            </div>

            <p className="text-muted" style={{ fontSize: '12px', margin: 0 }}>
              Search location by typing or click/drag the pin on the map to set central site GPS coordinates.
            </p>

            <InteractiveLocationPicker
              latitude={editProjectForm.coordinates.latitude}
              longitude={editProjectForm.coordinates.longitude}
              radiusMeters={editProjectForm.coordinates.radiusMeters}
              address={editProjectForm.coordinates.address || editProjectForm.location}
              onChange={({ latitude, longitude, address, radiusMeters }) => {
                setEditProjectForm((prev) => ({
                  ...prev,
                  location: prev.location || address,
                  coordinates: {
                    ...prev.coordinates,
                    latitude,
                    longitude,
                    address: address || prev.coordinates.address,
                    radiusMeters: radiusMeters || prev.coordinates.radiusMeters,
                  }
                }));
              }}
              height="240px"
            />

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 100px', gap: '8px' }}>
              <div>
                <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: '2px' }}>Latitude</label>
                <input
                  type="number"
                  step="any"
                  className="input"
                  placeholder="e.g. 10.0323"
                  value={editProjectForm.coordinates.latitude}
                  onChange={(e) => setEditProjectForm({
                    ...editProjectForm,
                    coordinates: { ...editProjectForm.coordinates, latitude: e.target.value }
                  })}
                />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: '2px' }}>Longitude</label>
                <input
                  type="number"
                  step="any"
                  className="input"
                  placeholder="e.g. 76.3262"
                  value={editProjectForm.coordinates.longitude}
                  onChange={(e) => setEditProjectForm({
                    ...editProjectForm,
                    coordinates: { ...editProjectForm.coordinates, longitude: e.target.value }
                  })}
                />
              </div>
              <div>
                <label style={{ fontSize: '11px', fontWeight: 600, color: 'var(--color-text-secondary)', display: 'block', marginBottom: '2px' }}>Radius (m)</label>
                <input
                  type="number"
                  className="input"
                  placeholder="200"
                  title="Geofence radius in meters"
                  value={editProjectForm.coordinates.radiusMeters}
                  onChange={(e) => setEditProjectForm({
                    ...editProjectForm,
                    coordinates: { ...editProjectForm.coordinates, radiusMeters: e.target.value }
                  })}
                />
              </div>
            </div>
          </div>
        </form>
      </Modal>

      {/* Universal Export Report Modal */}
      <ExportReportModal
        isOpen={exportModalConfig.isOpen}
        onClose={() => setExportModalConfig(prev => ({ ...prev, isOpen: false }))}
        title={exportModalConfig.title}
        reportType={exportModalConfig.reportType}
        projectId={projectId}
        projectCode={project?.code}
        defaultSupervisorId={project?.assignedSupervisor?._id}
      />

      {/* Seed Historical Data Modal */}
      {isSeedModalOpen && project && (
        <SeedDataModal
          isOpen={isSeedModalOpen}
          onClose={() => setIsSeedModalOpen(false)}
          project={project}
          onSuccess={() => {
            loadProjectData();
            loadPettyCash();
            loadMaterials();
            loadPurchases();
          }}
        />
      )}

      {/* Edit Existing Petty Cash Expense Modal */}
      {editingExpenseTx && (
        <EditExpenseModal
          isOpen={Boolean(editingExpenseTx)}
          onClose={() => setEditingExpenseTx(null)}
          projectId={projectId}
          transaction={editingExpenseTx}
          workersList={workersList}
          onSaved={() => {
            loadPettyCash();
            loadProjectData();
            loadProjectWorkers();
          }}
        />
      )}

      {/* Supervisor Geo-Attendance Settings Modal */}
      {project && (
        <GeoAttendanceSettingsModal
          isOpen={isGeoSettingsModalOpen}
          onClose={() => setIsGeoSettingsModalOpen(false)}
          project={project}
          onProjectUpdated={(updatedProject) => {
            setProject(updatedProject);
          }}
        />
      )}
    </div>
  );
}
