import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../hooks/useApi";
import {
  FileSpreadsheet,
  ArrowLeft,
  Layers,
  Check,
  AlertCircle,
  Award,
  Play,
  Activity,
  Flame,
  ArrowRight,
  Trash2,
  Beaker,
} from "lucide-react";
import * as XLSX from "xlsx";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
} from "recharts";
import { Link } from "react-router-dom";
import { SectionHeader } from "../components/SectionHeader";
import { Card, CardTitle } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { Input } from "../components/ui/Input";
import { Modal } from "../components/ui/Modal";
import { EmptyState } from "../components/ui/EmptyState";
import { PageLoading } from "../components/ui/LoadingSpinner";
import { Table } from "../components/ui/Table";
import { ToastContainer, useToast } from "../components/ui/Toast";

export const Batches: React.FC = () => {
  const queryClient = useQueryClient();
  const [selectedBatchId, setSelectedBatchId] = useState<string | null>(null);
  const toast = useToast();

  // Curing form inputs
  const [curingStart, setCuringStart] = useState(new Date().toISOString().split("T")[0]);
  const [curingDays, setCuringDays] = useState("28");

  // Delete confirmation modal
  const [deleteConfirmBatch, setDeleteConfirmBatch] = useState<{ id: string; name: string } | null>(null);

  // Undo delete batch state
  const [undoBatchToast, setUndoBatchToast] = useState<{ id: string; name: string } | null>(null);
  const pendingDeleteRef = React.useRef<{ id: string; timeoutId: any } | null>(null);

  React.useEffect(() => {
    return () => {
      if (pendingDeleteRef.current) {
        clearTimeout(pendingDeleteRef.current.timeoutId);
        api.delete(`/batches/${pendingDeleteRef.current.id}`).catch(console.error);
      }
    };
  }, []);

  // Delete batch mutation
  const deleteBatchMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/batches/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batches"] });
      toast.success("Deleted", "Batch deleted successfully.");
    },
    onError: (err: any) => {
      toast.error("Delete failed", err.response?.data?.error || "Failed to delete batch");
    },
  });

  const handleDeleteBatch = (id: string, batchName: string) => {
    setDeleteConfirmBatch({ id, name: batchName });
  };

  const handleDeleteConfirm = () => {
    if (!deleteConfirmBatch) return;
    const { id, name: batchName } = deleteConfirmBatch;
    setDeleteConfirmBatch(null);

    if (pendingDeleteRef.current) {
      clearTimeout(pendingDeleteRef.current.timeoutId);
      deleteBatchMutation.mutate(pendingDeleteRef.current.id);
    }

    const timeoutId = setTimeout(() => {
      deleteBatchMutation.mutate(id);
      pendingDeleteRef.current = null;
      setUndoBatchToast(null);
    }, 5000);

    pendingDeleteRef.current = { id, timeoutId };
    setUndoBatchToast({ id, name: batchName });
    setSelectedBatchId(null);
  };

  // Fetch all batches
  const { data: batches = [], isLoading: loadBatches } = useQuery<any[]>({
    queryKey: ["batches"],
    queryFn: () => api.get("/batches").then((res) => res.data),
  });

  // Fetch active batch details
  const { data: batchDetails, isLoading: loadDetails } = useQuery<any>({
    queryKey: ["batch-details", selectedBatchId],
    queryFn: () => api.get(`/batches/${selectedBatchId}`).then((res) => res.data),
    enabled: !!selectedBatchId,
  });

  // Batch-level curing mutation
  const batchCuringMutation = useMutation({
    mutationFn: (payload: { curing_start: string; curing_days: number }) =>
      api.post(`/batches/${selectedBatchId}/curing`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batch-details", selectedBatchId] });
      queryClient.invalidateQueries({ queryKey: ["batches"] });
      toast.success("Curing started", "Curing cycle started for all specimens in the batch.");
    },
    onError: (err: any) => {
      toast.error("Curing failed", err.response?.data?.error || "Failed to start curing");
    },
  });

  const handleExportBatchExcel = () => {
    if (!batchDetails || !batchDetails.bricks || batchDetails.bricks.length === 0) {
      toast.warning("No data", "No specimen data to export.");
      return;
    }

    const data = batchDetails.bricks.map((b: any) => {
      const area = b.length && b.breadth ? b.length * b.breadth : 0;
      return {
        "Specimen ID": b.brick_name,
        "Length (mm)": b.length || "—",
        "Breadth (mm)": b.breadth || "—",
        "Height (mm)": b.height || "—",
        "Weight (kg)": b.weight || "—",
        "Cross Area (mm²)": area || "—",
        "CTM Load (kN)": b.ctmTest?.load || "—",
        "Compressive Strength (MPa)": b.ctmTest?.compressive_strength ? parseFloat(b.ctmTest.compressive_strength.toFixed(2)) : "—",
        "Flexural Load (kN)": b.flexuralTest?.load || "—",
        "Flexural Strength (MPa)": b.flexuralTest?.flexural_strength ? parseFloat(b.flexuralTest.flexural_strength.toFixed(2)) : "—",
        "Water Dry Weight (kg)": b.waterAbsorptionTest?.dry_weight || "—",
        "Water Wet Weight (kg)": b.waterAbsorptionTest?.wet_weight || "—",
        "Water Absorption (%)": b.waterAbsorptionTest?.percentage ? parseFloat(b.waterAbsorptionTest.percentage.toFixed(2)) : "—",
        "Status": b.status,
        "Remarks": b.remarks || "—",
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, `Batch ${batchDetails.batch_code}`);
    XLSX.writeFile(workbook, `agricks-batch-${batchDetails.batch_code}-${new Date().toISOString().split("T")[0]}.xlsx`);
    toast.success("Exported", "Excel spreadsheet downloaded successfully.");
  };

  // Find best performing specimens in active batch
  const getBestPerformers = () => {
    if (!batchDetails || !batchDetails.bricks) return { ctm: null, flex: null, water: null, acid: null };

    let topCtm: any = null;
    let topFlex: any = null;
    let topWater: any = null;
    let topAcid: any = null;

    batchDetails.bricks.forEach((b: any) => {
      if (b.ctmTest?.compressive_strength) {
        if (!topCtm || b.ctmTest.compressive_strength > topCtm.ctmTest.compressive_strength) {
          topCtm = b;
        }
      }
      if (b.flexuralTest?.flexural_strength) {
        if (!topFlex || b.flexuralTest.flexural_strength > topFlex.flexuralTest.flexural_strength) {
          topFlex = b;
        }
      }
      if (b.waterAbsorptionTest && b.waterAbsorptionTest.percentage !== null) {
        if (!topWater || b.waterAbsorptionTest.percentage < topWater.waterAbsorptionTest.percentage) {
          topWater = b;
        }
      }
      if (b.acidCuringTest?.compressive_strength) {
        if (!topAcid || b.acidCuringTest.compressive_strength > topAcid.acidCuringTest.compressive_strength) {
          topAcid = b;
        }
      }
    });

    return { ctm: topCtm, flex: topFlex, water: topWater, acid: topAcid };
  };

  const { ctm: bestCtm, flex: bestFlex, water: bestWater, acid: bestAcid } = getBestPerformers();

  // Prepare chart datasets for Recharts
  const getChartData = () => {
    if (!batchDetails || !batchDetails.bricks) return [];
    return batchDetails.bricks.map((b: any) => ({
      name: b.brick_name,
      "Compressive Strength": b.ctmTest?.compressive_strength ? parseFloat(b.ctmTest.compressive_strength.toFixed(2)) : 0,
      "Flexural Strength": b.flexuralTest?.flexural_strength ? parseFloat(b.flexuralTest.flexural_strength.toFixed(2)) : 0,
      "Water Absorption": b.waterAbsorptionTest?.percentage ? parseFloat(b.waterAbsorptionTest.percentage.toFixed(2)) : 0,
      "Acid Strength": b.acidCuringTest?.compressive_strength ? parseFloat(b.acidCuringTest.compressive_strength.toFixed(2)) : 0,
    }));
  };

  const chartData = getChartData();

  if (selectedBatchId) {
    // BATCH DETAILS VIEW
    return (
      <div className="space-y-6 pb-12 animate-fade-in">
        {/* Back button and title */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                setSelectedBatchId(null);
                setCuringStart(new Date().toISOString().split("T")[0]);
                setCuringDays("28");
              }}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            {loadDetails ? (
              <div className="h-8 w-40 bg-slate-200 animate-pulse rounded" />
            ) : (
              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-xl font-bold text-slate-800">
                    Batch: {batchDetails.batch_name}
                  </h1>
                  <Badge variant="brand">Code: {batchDetails.batch_code}</Badge>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Casted: {new Date(batchDetails.casting_date).toLocaleDateString()} | {batchDetails.bricks?.length} specimens
                </p>
              </div>
            )}
          </div>

          {!loadDetails && (
            <div className="flex gap-2">
              <Button
                variant="outline"
                size="sm"
                icon={<FileSpreadsheet className="h-4 w-4" />}
                onClick={handleExportBatchExcel}
              >
                Export Excel
              </Button>
              <Button
                variant="danger"
                size="sm"
                icon={<Trash2 className="h-4 w-4" />}
                onClick={() => handleDeleteBatch(batchDetails.id, batchDetails.batch_name)}
              >
                Delete Batch
              </Button>
            </div>
          )}
        </div>

        {loadDetails ? (
          <PageLoading text="Loading batch details..." />
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            {/* Left Column: Recipe, Curing, Performers */}
            <div className="space-y-6">
              {/* Recipe */}
              <Card variant="glass" padding="lg">
                <CardTitle subtitle="Formulation composition">
                  <div className="flex items-center gap-2">
                    <Layers className="h-4 w-4 text-blue-600" />
                    Recipe Formulation
                  </div>
                </CardTitle>
                <div className="space-y-2 mt-4">
                  {batchDetails.materials.map((bm: any) => (
                    <div key={bm.id} className="flex justify-between items-center bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs">
                      <span className="font-medium text-slate-600">{bm.material_name}</span>
                      <span className="font-bold text-blue-600">
                        {bm.weight !== null && bm.weight !== undefined ? `${bm.weight} kg` : `${bm.volume} L`}
                      </span>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Curing Lifecycle */}
              <Card variant="glass" padding="lg">
                <CardTitle subtitle="Configure and start curing for all specimens">
                  <div className="flex items-center gap-2">
                    <Flame className="h-4 w-4 text-amber-500" />
                    Curing Lifecycle
                  </div>
                </CardTitle>

                {batchDetails.bricks[0]?.curing_start ? (
                  <div className="space-y-3 mt-4">
                    <div className="flex items-center gap-2 bg-emerald-500/5 border border-emerald-500/20 text-emerald-400 rounded-xl p-3">
                      <Check className="h-4 w-4 shrink-0" />
                      <span className="text-xs font-semibold">Curing active for the entire batch.</span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                        <span className="text-[10px] text-slate-500 block">Curing Start</span>
                        <span className="font-bold text-slate-800 text-xs">{new Date(batchDetails.bricks[0].curing_start).toLocaleDateString()}</span>
                      </div>
                      <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-200">
                        <span className="text-[10px] text-slate-500 block">Curing End</span>
                        <span className="font-bold text-slate-800 text-xs">{new Date(batchDetails.bricks[0].curing_end).toLocaleDateString()}</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 mt-4">
                    <p className="text-xs text-slate-400">Configure curing parameters and start curing for all specimens in this batch at once.</p>
                    <div className="bg-slate-50 p-3.5 border border-slate-200 rounded-xl space-y-3">
                      <Input
                        label="Start Date"
                        type="date"
                        value={curingStart}
                        onChange={(e) => setCuringStart(e.target.value)}
                      />
                      <Input
                        label="Duration (Days)"
                        type="number"
                        min={1}
                        value={curingDays}
                        onChange={(e) => setCuringDays(e.target.value)}
                      />
                      <Button
                        size="sm"
                        icon={<Play className="h-4 w-4" />}
                        onClick={() =>
                          batchCuringMutation.mutate({
                            curing_start: curingStart,
                            curing_days: parseInt(curingDays) || 28,
                          })
                        }
                        loading={batchCuringMutation.isPending}
                        className="w-full"
                      >
                        Start Batch Curing
                      </Button>
                    </div>
                  </div>
                )}
              </Card>

              {/* Performers */}
              <Card variant="glass" padding="lg">
                <CardTitle subtitle="Highest performing specimens by metric">
                  <div className="flex items-center gap-2">
                    <Award className="h-4 w-4 text-yellow-500" />
                    Performers Highlight
                  </div>
                </CardTitle>
                <div className="space-y-3 mt-4">
                  {bestCtm ? (
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[9px] text-slate-500 uppercase tracking-wider block">Top Compressive</span>
                        <Link to={`/bricks/${bestCtm.id}`} className="font-bold text-slate-900 hover:text-blue-600 text-xs mt-0.5 block transition-colors">
                          {bestCtm.brick_name}
                        </Link>
                      </div>
                      <span className="text-sm font-bold text-blue-600">{bestCtm.ctmTest.compressive_strength.toFixed(2)} MPa</span>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-500 italic">No compressive tests logged yet.</div>
                  )}

                  {bestFlex ? (
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[9px] text-slate-500 uppercase tracking-wider block">Top Flexural</span>
                        <Link to={`/bricks/${bestFlex.id}`} className="font-bold text-slate-900 hover:text-blue-600 text-xs mt-0.5 block transition-colors">
                          {bestFlex.brick_name}
                        </Link>
                      </div>
                      <span className="text-sm font-bold text-purple-600">{bestFlex.flexuralTest.flexural_strength.toFixed(2)} MPa</span>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-500 italic">No flexural tests logged yet.</div>
                  )}

                  {bestWater ? (
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[9px] text-slate-500 uppercase tracking-wider block">Lowest Water Absorption</span>
                        <Link to={`/bricks/${bestWater.id}`} className="font-bold text-slate-900 hover:text-blue-600 text-xs mt-0.5 block transition-colors">
                          {bestWater.brick_name}
                        </Link>
                      </div>
                      <span className="text-sm font-bold text-blue-600">{bestWater.waterAbsorptionTest.percentage.toFixed(2)}%</span>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-500 italic">No water absorption tests logged yet.</div>
                  )}

                  {bestAcid ? (
                    <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between">
                      <div>
                        <span className="text-[9px] text-slate-500 uppercase tracking-wider block">Top Acid Compressive</span>
                        <Link to={`/bricks/${bestAcid.id}`} className="font-bold text-slate-900 hover:text-blue-600 text-xs mt-0.5 block transition-colors">
                          {bestAcid.brick_name}
                        </Link>
                      </div>
                      <span className="text-sm font-bold text-amber-600">{bestAcid.acidCuringTest.compressive_strength.toFixed(2)} MPa</span>
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-500 italic">No acid curing tests logged yet.</div>
                  )}
                </div>
              </Card>
            </div>

            {/* Right: Charts & Table */}
            <div className="lg:col-span-2 space-y-6">
              {/* Charts */}
              <Card variant="glass" padding="lg">
                <CardTitle subtitle="Performance comparisons with conventional targets">
                  <div className="flex items-center gap-2">
                    <Activity className="h-4 w-4 text-indigo-400" />
                    Specimen Performance Comparisons
                  </div>
                </CardTitle>
                <div className="grid gap-6 md:grid-cols-2 mt-4">
                  {/* Chart 1: Compressive Strength */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-semibold text-slate-400 pl-1">Compressive Strength (Target: 10 MPa)</span>
                    <div className="h-56 bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                          <YAxis tickFormatter={(val) => `${val} MPa`} stroke="#64748b" fontSize={10} />
                          <Tooltip formatter={(value) => [`${value} MPa`, "Compressive"]} contentStyle={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderRadius: "8px" }} />
                          <Bar dataKey="Compressive Strength" fill="#10b981" radius={[4, 4, 0, 0]} />
                          <ReferenceLine y={10.0} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "Target (10.0)", fill: "#ef4444", fontSize: 9, position: "top" }} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Chart 2: Flexural Strength */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-semibold text-slate-400 pl-1">Flexural Strength (Target: 2 MPa)</span>
                    <div className="h-56 bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                          <YAxis tickFormatter={(val) => `${val} MPa`} stroke="#64748b" fontSize={10} />
                          <Tooltip formatter={(value) => [`${value} MPa`, "Flexural"]} contentStyle={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderRadius: "8px" }} />
                          <Bar dataKey="Flexural Strength" fill="#6366f1" radius={[4, 4, 0, 0]} />
                          <ReferenceLine y={2.0} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "Target (2.0)", fill: "#ef4444", fontSize: 9, position: "top" }} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Chart 3: Water Absorption */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-semibold text-slate-400 pl-1">Water Absorption (Target: Max 8%)</span>
                    <div className="h-56 bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                          <YAxis tickFormatter={(val) => `${val}%`} stroke="#64748b" fontSize={10} />
                          <Tooltip formatter={(value) => [`${value}%`, "Water Absorption"]} contentStyle={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderRadius: "8px" }} />
                          <Bar dataKey="Water Absorption" fill="#0ea5e9" radius={[4, 4, 0, 0]} />
                          <ReferenceLine y={8.0} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "Max (8.0%)", fill: "#ef4444", fontSize: 9, position: "top" }} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Chart 4: Acid Compressive Strength */}
                  <div className="space-y-2">
                    <span className="text-[10px] font-semibold text-slate-400 pl-1">Acid Compressive Strength (Target: 10 MPa)</span>
                    <div className="h-56 bg-slate-50 p-2 rounded-xl border border-slate-200">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={chartData} margin={{ top: 10, right: 10, left: -20, bottom: 5 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="name" stroke="#64748b" fontSize={10} />
                          <YAxis tickFormatter={(val) => `${val} MPa`} stroke="#64748b" fontSize={10} />
                          <Tooltip formatter={(value) => [`${value} MPa`, "Acid Strength"]} contentStyle={{ backgroundColor: "#ffffff", borderColor: "#e2e8f0", borderRadius: "8px" }} />
                          <Bar dataKey="Acid Strength" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                          <ReferenceLine y={10.0} stroke="#ef4444" strokeDasharray="4 4" label={{ value: "Target (10.0)", fill: "#ef4444", fontSize: 9, position: "top" }} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>
              </Card>

              {/* Specimens Table */}
              <Card variant="glass" padding="lg">
                <CardTitle>Batch Specimen Inventory</CardTitle>
                <div className="mt-4">
                  <Table
                    columns={[
                      { key: "brick_name", header: "Brick Name" },
                      {
                        key: "dims",
                        header: "Dims (mm)",
                        render: (row: any) =>
                          row.length && row.breadth && row.height
                            ? `${row.length}x${row.breadth}x${row.height}`
                            : "—",
                      },
                      {
                        key: "weight",
                        header: "Weight (kg)",
                        render: (row: any) => (row.weight ? `${row.weight} kg` : "—"),
                      },
                      {
                        key: "ctm",
                        header: "CTM (MPa)",
                        render: (row: any) => (
                          <span className="font-semibold text-blue-600">
                            {row.ctmTest ? row.ctmTest.compressive_strength.toFixed(2) : "—"}
                          </span>
                        ),
                        align: "right",
                      },
                      {
                        key: "flex",
                        header: "Flex (MPa)",
                        render: (row: any) => (
                          <span className="font-semibold text-purple-600">
                            {row.flexuralTest ? row.flexuralTest.flexural_strength.toFixed(2) : "—"}
                          </span>
                        ),
                        align: "right",
                      },
                      {
                        key: "water",
                        header: "H2O",
                        render: (row: any) => (
                          <span className="font-semibold text-blue-600">
                            {row.waterAbsorptionTest?.percentage ? `${row.waterAbsorptionTest.percentage.toFixed(2)}%` : "—"}
                          </span>
                        ),
                        align: "right",
                      },
                      {
                        key: "acid",
                        header: "Acid (MPa)",
                        render: (row: any) => (
                          <span className="font-semibold text-amber-500">
                            {row.acidCuringTest?.compressive_strength ? row.acidCuringTest.compressive_strength.toFixed(2) : "—"}
                          </span>
                        ),
                        align: "right",
                      },
                      {
                        key: "action",
                        header: "",
                        render: (row: any) => (
                          <Link
                            to={`/bricks/${row.id}`}
                            className="text-blue-600 hover:text-blue-700 inline-flex items-center gap-1 text-xs font-semibold"
                          >
                            Details
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        ),
                        align: "right",
                      },
                    ]}
                    data={batchDetails.bricks}
                    keyExtractor={(item: any) => item.id}
                  />
                </div>
              </Card>
            </div>
          </div>
        )}

        <ToastContainer toasts={toast.toasts} onDismiss={toast.dismissToast} />
      </div>
    );
  }

  // MASTER LISTING VIEW
  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <SectionHeader
        title="Casting Batches"
        subtitle="Monitor formulation recipes, track specimen curing progress, and view performance comparison indexes by batch."
      />

      {(() => {
        const visibleBatches = batches.filter((b) => !undoBatchToast || b.id !== undoBatchToast.id);
        return loadBatches ? (
          <PageLoading text="Loading batches..." />
        ) : visibleBatches.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleBatches.map((b: any) => (
              <div
                key={b.id}
                onClick={() => setSelectedBatchId(b.id)}
                className="group cursor-pointer"
              >
                <Card hover padding="lg" className="h-full flex flex-col">
                  <div className="flex-1 space-y-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="font-bold text-sm text-slate-900 group-hover:text-blue-600 transition-colors">{b.batch_name}</h3>
                        <Badge variant="outline" size="sm">Code: {b.batch_code}</Badge>
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1">
                        {new Date(b.casting_date).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      {b.materials.map((bm: any) => (
                        <Badge key={bm.id} variant="outline" size="sm">
                          {bm.material_name}: {bm.weight !== null && bm.weight !== undefined ? `${bm.weight} kg` : `${bm.volume} L`}
                        </Badge>
                      ))}
                    </div>
                  </div>

                  <div className="flex justify-between items-center pt-3.5 mt-3.5 border-t border-slate-200">
                    <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wider">
                      {b._count?.bricks || b.bricks?.length || 0} specimens
                    </span>
                    <span className="text-blue-600 group-hover:translate-x-1 transition-transform inline-flex items-center gap-1 text-[10px] font-semibold">
                      Analyze
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </div>
                </Card>
              </div>
            ))}
          </div>
        ) : (
          <Card padding="lg">
            <EmptyState
              icon={<Beaker className="h-8 w-8" />}
              title="No Casting Batches Recorded"
              description="Create a casting batch under the Casting page to populate specimen inventory."
            />
          </Card>
        );
      })()}

      {/* Delete Confirmation Modal */}
      <Modal
        open={!!deleteConfirmBatch}
        onClose={() => setDeleteConfirmBatch(null)}
        title="Delete Batch"
        description="This action is permanent."
        size="sm"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setDeleteConfirmBatch(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={deleteBatchMutation.isPending}
              onClick={handleDeleteConfirm}
            >
              Delete
            </Button>
          </div>
        }
      >
        <div className="flex items-start gap-3 bg-red-500/5 border border-red-500/15 rounded-xl p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-500/10 text-red-400">
            <AlertCircle className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-200">
              Are you sure you want to delete batch "{deleteConfirmBatch?.name}"?
            </p>
            <p className="text-xs text-slate-500 mt-1">
              This will permanently delete all specimens and tests within it.
            </p>
          </div>
        </div>
      </Modal>

      {/* Undo Batch Toast */}
      {undoBatchToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center justify-between gap-4 bg-white border border-red-300 px-5 py-3 rounded-2xl shadow-2xl shadow-slate-200 animate-fade-in max-w-sm w-[90%]">
          <div className="flex items-center gap-2 overflow-hidden">
            <AlertCircle className="h-5 w-5 text-red-400 shrink-0" />
            <span className="text-xs font-semibold text-slate-700 truncate max-w-[160px]">
              Deleted "{undoBatchToast.name}"
            </span>
          </div>
          <button
            onClick={() => {
              if (pendingDeleteRef.current) {
                clearTimeout(pendingDeleteRef.current.timeoutId);
                pendingDeleteRef.current = null;
              }
              setUndoBatchToast(null);
            }}
            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-[10px] uppercase tracking-wider transition-colors shrink-0"
          >
            Undo
          </button>
        </div>
      )}

      <ToastContainer toasts={toast.toasts} onDismiss={toast.dismissToast} />
    </div>
  );
};
