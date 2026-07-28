import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "../hooks/useApi";
import {
  Plus,
  Trash2,
  AlertCircle,
  Calendar,
  FileMinus,
  FlaskRound as Flask,
  Weight,
  Ruler,
  ArrowRight,
  FlaskConical,
  Droplets,
  X,
  Package,
  Box,
} from "lucide-react";
import { Link } from "react-router-dom";
import { SectionHeader } from "../components/SectionHeader";
import { Card, CardHeader, CardTitle, CardContent } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { Select } from "../components/ui/Select";
import { Badge } from "../components/ui/Badge";
import { Modal } from "../components/ui/Modal";
import { EmptyState } from "../components/ui/EmptyState";
import { ToastContainer, useToast } from "../components/ui/Toast";
import { useAuth } from "../context/AuthContext";
import { NavigationBlocker } from "../components/NavigationBlocker";

interface SelectedMaterial {
  material_id: string | null;
  material_name: string;
  weight?: number | null;
  volume?: number | null;
}

// Skeleton for past logs
const LogSkeleton: React.FC = () => (
  <div className="bg-white border border-slate-200 rounded-xl p-3.5 animate-pulse space-y-3">
    <div className="flex justify-between">
      <div className="space-y-1.5">
        <div className="h-4 w-28 bg-slate-200 rounded" />
        <div className="h-3 w-20 bg-slate-200 rounded" />
      </div>
      <div className="h-3 w-16 bg-slate-200 rounded" />
    </div>
    <div className="flex gap-1.5">
      <div className="h-5 w-24 bg-slate-200 rounded-full" />
      <div className="h-5 w-20 bg-slate-200 rounded-full" />
    </div>
    <div className="flex justify-between pt-2.5 border-t border-slate-200">
      <div className="h-3 w-24 bg-slate-200 rounded" />
      <div className="h-3 w-6 bg-slate-200 rounded" />
    </div>
  </div>
);

export const Casting: React.FC = () => {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const toast = useToast();

  const [batchName, setBatchName] = useState("");
  const [batchCode, setBatchCode] = useState("");
  const [castingDate, setCastingDate] = useState(new Date().toISOString().split("T")[0]);
  const [numberOfBricks, setNumberOfBricks] = useState("20");
  const [selectedMaterials, setSelectedMaterials] = useState<SelectedMaterial[]>([]);
  const [typedMaterialName, setTypedMaterialName] = useState("");
  const [typedMaterialWeight, setTypedMaterialWeight] = useState("");
  const [selectedMaterialId, setSelectedMaterialId] = useState("");
  const [typedMaterialVolume, setTypedMaterialVolume] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const { data: catalogMaterials = [] } = useQuery<any[]>({
    queryKey: ["materials"],
    queryFn: () => api.get("/materials").then((res) => res.data),
  });

  const { data: batches = [], isLoading: loadBatches } = useQuery<any[]>({
    queryKey: ["batches"],
    queryFn: () => api.get("/batches").then((res) => res.data),
  });

  const isDirty = (
    batchName !== "" ||
    batchCode !== "" ||
    castingDate !== new Date().toISOString().split("T")[0] ||
    numberOfBricks !== "20" ||
    selectedMaterials.length > 0 ||
    typedMaterialName !== "" ||
    typedMaterialWeight !== "" ||
    selectedMaterialId !== "" ||
    typedMaterialVolume !== ""
  );

  const draftKey = user?.activeProjectId ? `draft_casting_${user.activeProjectId}` : "draft_casting";

  const saveDraft = () => {
    const draftData = {
      batchName, batchCode, castingDate, numberOfBricks, selectedMaterials,
      typedMaterialName, typedMaterialWeight, selectedMaterialId, typedMaterialVolume
    };
    localStorage.setItem(draftKey, JSON.stringify(draftData));
    toast.success("Draft Saved", "Your casting progress has been securely saved locally.");
  };

  const clearDraft = () => {
    localStorage.removeItem(draftKey);
  };

  React.useEffect(() => {
    const draft = localStorage.getItem(draftKey);
    if (draft) {
      try {
        const data = JSON.parse(draft);
        setBatchName(data.batchName || "");
        setBatchCode(data.batchCode || "");
        setCastingDate(data.castingDate || new Date().toISOString().split("T")[0]);
        setNumberOfBricks(data.numberOfBricks || "20");
        setSelectedMaterials(data.selectedMaterials || []);
        setTypedMaterialName(data.typedMaterialName || "");
        setTypedMaterialWeight(data.typedMaterialWeight || "");
        setSelectedMaterialId(data.selectedMaterialId || "");
        setTypedMaterialVolume(data.typedMaterialVolume || "");
        toast.info("Draft Loaded", "We restored your unsaved progress from earlier.");
      } catch (e) { }
    }
  }, [draftKey]);

  const createBatchMutation = useMutation({
    mutationFn: (newBatch: any) => api.post("/batches", newBatch),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batches"] });
      queryClient.invalidateQueries({ queryKey: ["bricks"] });
      resetForm();
      localStorage.removeItem(draftKey);
      toast.success("Batch created", "Bricks have been generated automatically.");
    },
    onError: (err: any) => {
      setError(err.response?.data?.error || "Failed to create batch");
    },
  });

  const deleteBatchMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/batches/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["batches"] });
      queryClient.invalidateQueries({ queryKey: ["bricks"] });
      setDeleteConfirmId(null);
      toast.success("Batch deleted", "The batch and all associated bricks have been removed.");
    },
    onError: (err: any) => {
      toast.error("Delete failed", err.response?.data?.error || "Failed to delete batch");
    },
  });

  const resetForm = () => {
    setBatchName("");
    setBatchCode("");
    setCastingDate(new Date().toISOString().split("T")[0]);
    setNumberOfBricks("20");
    setSelectedMaterials([]);
    setTypedMaterialName("");
    setTypedMaterialWeight("");
    setSelectedMaterialId("");
    setTypedMaterialVolume("");
    setError(null);
  };

  const addCompositionItem = () => {
    if (!typedMaterialName.trim()) {
      toast.warning("Name required", "Please enter a compound name.");
      return;
    }
    const weightVal = parseFloat(typedMaterialWeight);
    if (isNaN(weightVal) || weightVal <= 0) {
      toast.warning("Invalid weight", "Please enter a valid weight in kg.");
      return;
    }
    if (selectedMaterials.some((sm) => sm.material_name.toLowerCase() === typedMaterialName.trim().toLowerCase())) {
      toast.warning("Duplicate", "Material with this name already added.");
      return;
    }
    setSelectedMaterials([
      ...selectedMaterials,
      {
        material_id: null,
        material_name: typedMaterialName.trim(),
        weight: weightVal,
        volume: null,
      },
    ]);
    setTypedMaterialName("");
    setTypedMaterialWeight("");
  };

  const addCatalogMaterial = () => {
    if (!selectedMaterialId) {
      toast.warning("Select material", "Please select a catalog material.");
      return;
    }
    const volumeVal = parseFloat(typedMaterialVolume);
    if (isNaN(volumeVal) || volumeVal <= 0) {
      toast.warning("Invalid volume", "Please enter a valid volume in Liters.");
      return;
    }
    const material = catalogMaterials.find((m) => m.id === selectedMaterialId);
    if (!material) return;
    if (selectedMaterials.some((sm) => sm.material_id === selectedMaterialId)) {
      toast.warning("Duplicate", "Material already added.");
      return;
    }
    setSelectedMaterials([
      ...selectedMaterials,
      {
        material_id: selectedMaterialId,
        material_name: material.name,
        weight: null,
        volume: volumeVal,
      },
    ]);
    setSelectedMaterialId("");
    setTypedMaterialVolume("");
  };

  const removeMaterialFromComposition = (index: number) => {
    setSelectedMaterials(selectedMaterials.filter((_, i) => i !== index));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!batchName.trim()) {
      setError("Batch Name is required.");
      return;
    }
    if (!batchCode.trim()) {
      setError("Batch ID Prefix is required.");
      return;
    }
    if (selectedMaterials.length === 0) {
      setError("At least one material must be added to the composition.");
      return;
    }

    createBatchMutation.mutate({
      batch_name: batchName,
      batch_code: batchCode.trim().toUpperCase(),
      casting_date: castingDate,
      number_of_bricks: parseInt(numberOfBricks),
      materials: selectedMaterials.map((sm) => ({
        material_id: sm.material_id,
        material_name: sm.material_name,
        weight: sm.weight,
        volume: sm.volume,
      })),
    });
  };

  const totalWeight = selectedMaterials.reduce((sum, sm) => sum + (sm.weight || 0), 0);
  const totalVolume = selectedMaterials.reduce((sum, sm) => sum + (sm.volume || 0), 0);

  const catalogOptions = catalogMaterials.map((m: any) => ({
    value: m.id,
    label: m.name,
  }));

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      <SectionHeader
        title="New Casting Batch"
        subtitle="Log an experimental brick recipe, casting quantity, and automatically generate brick profiles."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* ===== CASTING FORM (2/3) ===== */}
        <div className="lg:col-span-2 space-y-6">
          <Card variant="glass" padding="lg" className="hover:border-slate-300 transition-all duration-300">
            {error && (
              <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 text-red-600 p-3.5 rounded-xl text-sm mb-5 animate-fade-in">
                <AlertCircle className="h-4 w-4 flex-shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Row 1: Batch Name, ID Prefix, Bricks Count */}
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="sm:col-span-2">
                  <Input
                    id="input-batch-name"
                    label="Batch Name"
                    placeholder="e.g. Fly Ash Experimental"
                    value={batchName}
                    onChange={(e) => setBatchName(e.target.value)}
                    required
                    icon={<Flask className="h-4 w-4" />}
                  />
                </div>
                <div>
                  <Input
                    id="input-batch-code"
                    label="Batch ID Prefix"
                    placeholder="e.g. A, B, FA"
                    value={batchCode}
                    onChange={(e) => setBatchCode(e.target.value)}
                    required
                    className="uppercase"
                  />
                </div>
                <div>
                  <Input
                    id="input-bricks-count"
                    label="Bricks Count"
                    type="number"
                    min={1}
                    value={numberOfBricks}
                    onChange={(e) => setNumberOfBricks(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* Row 2: Casting Date */}
              <div className="grid gap-4 sm:grid-cols-2">
                <Input
                  id="input-casting-date"
                  label="Casting Date"
                  type="date"
                  required
                  value={castingDate}
                  onChange={(e) => setCastingDate(e.target.value)}
                  icon={<Calendar className="h-4 w-4" />}
                />
              </div>

              {/* === SECTION: Experimental Composition === */}
              <div className="space-y-4 pt-5 border-t border-slate-200">
                <div className="flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-blue-600" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-700">1. Experimental Composition</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Type custom compounds and their added mass weights in kilograms.</p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3 items-end">
                  <div className="sm:col-span-1">
                    <Input
                      id="input-compound-name"
                      label="Compound/Material Name"
                      placeholder="e.g. Fly Ash, Quarry Dust"
                      value={typedMaterialName}
                      onChange={(e) => setTypedMaterialName(e.target.value)}
                    />
                  </div>
                  <div>
                    <Input
                      id="input-compound-weight"
                      label="Weight"
                      type="number"
                      step="any"
                      placeholder="Weight (kg)"
                      value={typedMaterialWeight}
                      onChange={(e) => setTypedMaterialWeight(e.target.value)}
                      suffix="kg"
                    />
                  </div>
                  <div>
                    <Button
                      type="button"
                      onClick={addCompositionItem}
                      icon={<Plus className="h-4 w-4" />}
                      variant="outline"
                      className="w-full"
                    >
                      Add Compound
                    </Button>
                  </div>
                </div>
              </div>

              {/* === SECTION: Catalog Materials === */}
              <div className="space-y-4 pt-5 border-t border-slate-200">
                <div className="flex items-center gap-2">
                  <Box className="h-4 w-4 text-blue-400" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-700">2. Catalog Reusable Materials</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Select existing materials from inventory catalog and specify volumes in Liters.</p>
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-3 items-end">
                  <div className="sm:col-span-1">
                    <Select
                      label="Select Reusable Material"
                      options={catalogOptions}
                      value={selectedMaterialId}
                      onChange={(e) => setSelectedMaterialId(e.target.value)}
                      placeholder="-- Choose Catalog Material --"
                    />
                  </div>
                  <div>
                    <Input
                      label="Volume"
                      type="number"
                      step="any"
                      placeholder="Volume (L)"
                      value={typedMaterialVolume}
                      onChange={(e) => setTypedMaterialVolume(e.target.value)}
                      suffix="L"
                    />
                  </div>
                  <div>
                    <Button
                      type="button"
                      onClick={addCatalogMaterial}
                      icon={<Plus className="h-4 w-4" />}
                      variant="outline"
                      className="w-full"
                    >
                      Add Material
                    </Button>
                  </div>
                </div>
              </div>

              {/* === SELECTED MATERIALS LIST === */}
              <div className="pt-5 border-t border-slate-200">
                <h3 className="text-sm font-semibold text-slate-700 mb-4">Composition & Reusable Materials List</h3>

                {selectedMaterials.length > 0 ? (
                  <div className="space-y-2">
                    {selectedMaterials.map((sm, index) => (
                      <div
                        key={index}
                        className="group flex items-center justify-between gap-3 bg-white border border-slate-200 rounded-xl p-3.5 hover:border-slate-300 transition-all duration-200"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-500/5 text-blue-600 border border-blue-500/10">
                            {sm.weight !== null ? <Weight className="h-4 w-4" /> : <Ruler className="h-4 w-4" />}
                          </div>
                          <span className="text-sm font-medium text-slate-700 truncate">
                            {sm.material_name}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <Badge variant={sm.weight !== null ? "brand" : "info"} size="sm">
                            {sm.weight !== null ? `${sm.weight} kg` : `${sm.volume} L`}
                          </Badge>
                          <button
                            type="button"
                            onClick={() => removeMaterialFromComposition(index)}
                            className="p-1.5 text-slate-600 hover:text-red-400 transition-colors rounded-lg hover:bg-red-500/10 opacity-0 group-hover:opacity-100"
                            title="Remove material"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}

                    {/* Summary bar */}
                    <div className="flex items-center gap-4 bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
                      <div className="flex items-center gap-2">
                        <Weight className="h-3.5 w-3.5 text-blue-600" />
                        <span className="text-slate-500">Total Weight:</span>
                        <span className="font-bold text-blue-600">{totalWeight.toFixed(2)} kg</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <Droplets className="h-3.5 w-3.5 text-blue-400" />
                        <span className="text-slate-500">Total Volume:</span>
                        <span className="font-bold text-blue-400">{totalVolume.toFixed(2)} L</span>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col items-center justify-center py-8 text-sm text-slate-500 bg-slate-50 border border-dashed border-slate-300 rounded-xl">
                    <Package className="h-8 w-8 text-slate-400 mb-2" />
                    <span>No composition items added yet.</span>
                    <span className="text-xs text-slate-500 mt-0.5">Add custom compounds or catalog materials above.</span>
                  </div>
                )}
              </div>

              {/* Submit */}
              <div className="flex justify-end gap-3 pt-5 border-t border-slate-200">
                {isDirty && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={saveDraft}
                    className="sm:w-auto"
                  >
                    Save to Draft
                  </Button>
                )}
                <Button
                  type="submit"
                  loading={createBatchMutation.isPending}
                  icon={<Plus className="h-4 w-4" />}
                  size="lg"
                >
                  Create Batch & Generate Bricks
                </Button>
              </div>
            </form>
          </Card>
        </div>

        {/* ===== PAST CASTING LOGS (1/3) ===== */}
        <div className="space-y-6">
          <Card variant="glass" padding="lg" className="hover:border-slate-300 transition-all duration-300">
            <CardHeader>
              <CardTitle subtitle="Previously recorded casting batches">
                <span className="flex items-center gap-2">
                  <Calendar className="h-4 w-4 text-blue-400" />
                  Past Casting Logs
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 max-h-[600px] overflow-y-auto pr-1 scrollbar-thin">
              {loadBatches ? (
                <div className="space-y-3">
                  <LogSkeleton />
                  <LogSkeleton />
                  <LogSkeleton />
                </div>
              ) : batches.length > 0 ? (
                batches.map((b: any) => (
                  <div
                    key={b.id}
                    className="bg-white border border-slate-200 rounded-xl p-3.5 hover:border-slate-300 hover:bg-slate-50 transition-all duration-200 group"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <div>
                        <h4 className="text-sm font-bold text-slate-800 group-hover:text-blue-600 transition-colors">{b.batch_name}</h4>
                        <span className="text-[10px] text-blue-600 font-semibold uppercase tracking-wider">
                          ID Prefix: {b.batch_code}
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-500 shrink-0 ml-2">
                        {new Date(b.casting_date).toLocaleDateString()}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {b.materials?.map((bm: any) => (
                        <Badge key={bm.id} variant="outline" size="sm">
                          {bm.material_name}: {bm.weight !== null ? `${bm.weight} kg` : `${bm.volume} L`}
                        </Badge>
                      ))}
                    </div>

                    <div className="flex justify-between items-center pt-2.5 border-t border-slate-200">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
                          {b._count?.bricks || b.bricks?.length || 0} Bricks
                        </span>
                        <Link
                          to="/batches"
                          className="text-[10px] text-blue-600 hover:text-blue-700 transition-colors font-semibold inline-flex items-center gap-0.5"
                        >
                          View<ArrowRight className="h-3 w-3" />
                        </Link>
                      </div>
                      {user?.role === "Admin" && (
                        <button
                          onClick={() => setDeleteConfirmId(b.id)}
                          className="p-1.5 rounded-lg text-slate-600 hover:text-red-400 hover:bg-red-500/10 transition-all opacity-0 group-hover:opacity-100"
                          title="Delete Batch"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              ) : (
                <EmptyState
                  icon={<FileMinus className="h-8 w-8" />}
                  title="No casting batches"
                  description="No casting batches recorded yet. Create your first batch using the form."
                />
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Modal
        open={!!deleteConfirmId}
        onClose={() => setDeleteConfirmId(null)}
        title="Delete Batch"
        description="This will permanently delete all associated bricks and test results."
        size="sm"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={deleteBatchMutation.isPending}
              onClick={() => {
                if (deleteConfirmId) deleteBatchMutation.mutate(deleteConfirmId);
              }}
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
            <p className="text-sm font-medium text-slate-800">
              Are you sure you want to delete this batch?
            </p>
            <p className="text-xs text-slate-500 mt-1">
              This action is permanent. All bricks, test results (CTM, flexural, water absorption, acid curing), and associated data will be removed.
            </p>
          </div>
        </div>
      </Modal>

      <NavigationBlocker isDirty={isDirty} onSaveDraft={saveDraft} onDiscard={clearDraft} />

      <ToastContainer toasts={toast.toasts} onDismiss={toast.dismissToast} />
    </div>
  );
};
