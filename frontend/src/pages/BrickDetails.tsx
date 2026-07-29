import React, { useState } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, API_ORIGIN } from "../hooks/useApi";
import {
  ArrowLeft,
  Scale,
  Camera,
  Flame,
  Save,
  Play,
  Check,
  AlertCircle,
  Trash2,
  Ruler,
  Weight,
  Beaker,
  Droplets,
  Gauge,
  Gem,
} from "lucide-react";
import { Card, CardTitle } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Input } from "../components/ui/Input";
import { PageLoading } from "../components/ui/LoadingSpinner";
import { Modal } from "../components/ui/Modal";
import { ToastContainer, useToast } from "../components/ui/Toast";
import { NavigationBlocker } from "../components/NavigationBlocker";

export const BrickDetails: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const toast = useToast();

  // State
  const [length, setLength] = useState("");
  const [breadth, setBreadth] = useState("");
  const [height, setHeight] = useState("");
  const [weight, setWeight] = useState("");
  const [remarks, setRemarks] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);

  const [ctmLoad, setCtmLoad] = useState("");
  const [ctmDate, setCtmDate] = useState(new Date().toISOString().split("T")[0]);

  const [flexLoad, setFlexLoad] = useState("");
  const [flexDate, setFlexDate] = useState(new Date().toISOString().split("T")[0]);
  const [flexSpan, setFlexSpan] = useState("100");

  const [waterDryWeight, setWaterDryWeight] = useState("");
  const [waterStartDate, setWaterStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [waterWetWeight, setWaterWetWeight] = useState("");
  const [waterCompleteDate, setWaterCompleteDate] = useState(new Date().toISOString().split("T")[0]);

  const [acidStartDate, setAcidStartDate] = useState(new Date().toISOString().split("T")[0]);
  const [acidLoad, setAcidLoad] = useState("");
  const [acidCompleteDate, setAcidCompleteDate] = useState(new Date().toISOString().split("T")[0]);

  const [customTestName, setCustomTestName] = useState("");
  const [customTestValue, setCustomTestValue] = useState("");
  const [customTestUnit, setCustomTestUnit] = useState("");
  const [customTestDate, setCustomTestDate] = useState(new Date().toISOString().split("T")[0]);
  const [customTestNotes, setCustomTestNotes] = useState("");

  const [activeTab, setActiveTab] = useState<"specs" | "acid" | "ctm" | "flex" | "water" | "custom">("specs");

  // Delete confirmation modal
  const [deleteConfirmBrick, setDeleteConfirmBrick] = useState(false);
  // Undo state
  const [undoBrickToast, setUndoBrickToast] = useState<{ id: string; name: string } | null>(null);
  const pendingDeleteRef = React.useRef<{ id: string; timeoutId: any } | null>(null);

  // Acid restart modal
  const [acidRestartConfirm, setAcidRestartConfirm] = useState(false);

  React.useEffect(() => {
    return () => {
      if (pendingDeleteRef.current) {
        clearTimeout(pendingDeleteRef.current.timeoutId);
        api.delete(`/bricks/${pendingDeleteRef.current.id}`).catch(console.error);
      }
    };
  }, []);

  const draftKey = `draft_brick_${id}`;

  const saveDraft = () => {
    const draftData = {
      length, breadth, height, weight, remarks,
      ctmLoad, ctmDate,
      flexLoad, flexDate,
    };
    localStorage.setItem(draftKey, JSON.stringify(draftData));
    toast.success("Draft Saved", "Your unsubmitted test values have been securely saved locally.");
  };

  const clearDraft = () => {
    localStorage.removeItem(draftKey);
  };

  // Fetch Brick
  const { data: brick, isLoading, isError } = useQuery<any>({
    queryKey: ["brick", id],
    queryFn: () => api.get(`/bricks/${id}`).then((res) => res.data),
    enabled: !!id,
  });

  const isInitialized = React.useRef(false);

  React.useEffect(() => {
    if (!brick) return;

    // We only want to initialize from server or draft exactly once 
    // to prevent background refetches from wiping user inputs.
    if (isInitialized.current) return;
    isInitialized.current = true;

    // Load from Draft first
    const draft = localStorage.getItem(draftKey);
    let loadedFromDraft = false;

    if (draft) {
      try {
        const data = JSON.parse(draft);
        // Only load if valid
        setLength(data.length || "");
        setBreadth(data.breadth || "");
        setHeight(data.height || "");
        setWeight(data.weight || "");
        setRemarks(data.remarks || "");
        setCtmLoad(data.ctmLoad || "");
        if (data.ctmDate) setCtmDate(data.ctmDate);
        setFlexLoad(data.flexLoad || "");
        if (data.flexDate) setFlexDate(data.flexDate);

        loadedFromDraft = true;
        toast.info("Draft Loaded", "We restored your unsaved test measurements from earlier.");
      } catch (e) { }
    }

    // If no draft was loaded, initialize from server payload
    if (!loadedFromDraft) {
      setLength(brick.length !== null ? String(brick.length) : "");
      setBreadth(brick.breadth !== null ? String(brick.breadth) : "");
      setHeight(brick.height !== null ? String(brick.height) : "");
      setWeight(brick.weight !== null ? String(brick.weight) : "");
      setRemarks(brick.remarks || "");
      if (brick.ctmTest) {
        setCtmLoad(String(brick.ctmTest.load));
        setCtmDate(new Date(brick.ctmTest.test_date).toISOString().split("T")[0]);
      }
      if (brick.flexuralTest) {
        setFlexLoad(String(brick.flexuralTest.load));
        setFlexDate(new Date(brick.flexuralTest.test_date).toISOString().split("T")[0]);
      }
      if (brick.waterAbsorptionTest) {
        setWaterDryWeight(String(brick.waterAbsorptionTest.dry_weight));
        setWaterStartDate(new Date(brick.waterAbsorptionTest.start_date).toISOString().split("T")[0]);
        if (brick.waterAbsorptionTest.wet_weight !== null) {
          setWaterWetWeight(String(brick.waterAbsorptionTest.wet_weight));
          setWaterCompleteDate(new Date(brick.waterAbsorptionTest.test_date).toISOString().split("T")[0]);
        }
      }
      if (brick.acidCuringTest) {
        setAcidStartDate(new Date(brick.acidCuringTest.start_date).toISOString().split("T")[0]);
        if (brick.acidCuringTest.load !== null) {
          setAcidLoad(String(brick.acidCuringTest.load));
          setAcidCompleteDate(new Date(brick.acidCuringTest.test_date).toISOString().split("T")[0]);
        }
      }
    }
  }, [brick, draftKey]);

  const isDirty = React.useMemo(() => {
    if (!brick) return false;
    if (length !== (brick.length !== null ? String(brick.length) : "")) return true;
    if (breadth !== (brick.breadth !== null ? String(brick.breadth) : "")) return true;
    if (height !== (brick.height !== null ? String(brick.height) : "")) return true;
    if (weight !== (brick.weight !== null ? String(brick.weight) : "")) return true;
    if (remarks !== (brick.remarks || "")) return true;
    if (imageFile !== null) return true;

    if (brick.ctmTest) {
      if (ctmLoad !== String(brick.ctmTest.load)) return true;
      if (ctmDate !== new Date(brick.ctmTest.test_date).toISOString().split("T")[0]) return true;
    } else {
      if (ctmLoad !== "") return true;
    }

    if (brick.flexuralTest) {
      if (flexLoad !== String(brick.flexuralTest.load)) return true;
      if (flexDate !== new Date(brick.flexuralTest.test_date).toISOString().split("T")[0]) return true;
    } else {
      if (flexLoad !== "") return true;
    }

    return false;
  }, [length, breadth, height, weight, remarks, imageFile, ctmLoad, ctmDate, flexLoad, flexDate, brick]);

  // Mutations
  const updateSpecsMutation = useMutation({
    mutationFn: (formData: FormData) =>
      api.put(`/bricks/${id}`, formData, {
        headers: { "Content-Type": "multipart/form-data" },
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brick", id] });
      queryClient.invalidateQueries({ queryKey: ["bricks"] });
      setImageFile(null);
      setImagePreview(null);
      clearDraft();
      toast.success("Updated", "Specifications updated successfully.");
    },
    onError: (err: any) => {
      toast.error("Update failed", err.response?.data?.error || "Failed to update specifications");
    },
  });

  const ctmMutation = useMutation({
    mutationFn: (data: { load: number; test_date: string }) =>
      api.post(`/tests/ctm/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brick", id] });
      queryClient.invalidateQueries({ queryKey: ["bricks"] });
      clearDraft();
      toast.success("CTM saved", "CTM test result logged successfully.");
    },
    onError: (err: any) => {
      toast.error("CTM failed", err.response?.data?.error || "Failed to save CTM test");
    },
  });

  const flexMutation = useMutation({
    mutationFn: (data: { load: number; test_date: string; span: number }) =>
      api.post(`/tests/flexural/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brick", id] });
      queryClient.invalidateQueries({ queryKey: ["bricks"] });
      clearDraft();
      toast.success("Flexural saved", "Flexural test result logged successfully.");
    },
    onError: (err: any) => {
      toast.error("Flexural failed", err.response?.data?.error || "Failed to save flexural test");
    },
  });

  const waterStartMutation = useMutation({
    mutationFn: (data: { dry_weight: number; start_date: string }) =>
      api.post(`/tests/water/${id}/start`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brick", id] });
      queryClient.invalidateQueries({ queryKey: ["bricks"] });
      toast.success("Water test started", "Water absorption immersion started.");
    },
    onError: (err: any) => {
      toast.error("Water start failed", err.response?.data?.error || "Failed to start water test");
    },
  });

  const waterCompleteMutation = useMutation({
    mutationFn: (data: { wet_weight: number; test_date: string }) =>
      api.post(`/tests/water/${id}/complete`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brick", id] });
      queryClient.invalidateQueries({ queryKey: ["bricks"] });
      toast.success("Water test completed", "Water absorption test completed.");
    },
    onError: (err: any) => {
      toast.error("Water complete failed", err.response?.data?.error || "Failed to complete water test");
    },
  });

  const customTestMutation = useMutation({
    mutationFn: (data: any) => api.post(`/tests/custom/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brick", id] });
      queryClient.invalidateQueries({ queryKey: ["bricks"] });
      setCustomTestName("");
      setCustomTestValue("");
      setCustomTestUnit("");
      setCustomTestNotes("");
      toast.success("Custom test saved", "Custom test result logged.");
    },
    onError: (err: any) => {
      toast.error("Custom test failed", err.response?.data?.error || "Failed to save custom test");
    },
  });

  const acidStartMutation = useMutation({
    mutationFn: (data: { start_date: string }) =>
      api.post(`/tests/acid/${id}/start`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brick", id] });
      queryClient.invalidateQueries({ queryKey: ["bricks"] });
      toast.success("Acid curing started", "Acid curing cycle started.");
    },
    onError: (err: any) => {
      toast.error("Acid start failed", err.response?.data?.error || "Failed to start acid curing");
    },
  });

  const acidCompleteMutation = useMutation({
    mutationFn: (data: { load: number; test_date: string }) =>
      api.post(`/tests/acid/${id}/complete`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["brick", id] });
      queryClient.invalidateQueries({ queryKey: ["bricks"] });
      toast.success("Acid curing completed", "Acid curing test completed.");
    },
    onError: (err: any) => {
      toast.error("Acid complete failed", err.response?.data?.error || "Failed to complete acid curing");
    },
  });

  const deleteBrickMutation = useMutation({
    mutationFn: (brickId: string) => api.delete(`/bricks/${brickId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["bricks"] });
      navigate("/bricks");
    },
    onError: (err: any) => {
      toast.error("Delete failed", err.response?.data?.error || "Failed to delete brick");
    },
  });

  const handleDeleteBrickClick = () => {
    if (!brick) return;
    setDeleteConfirmBrick(true);
  };

  const handleDeleteConfirm = () => {
    if (!brick) return;
    setDeleteConfirmBrick(false);
    if (pendingDeleteRef.current) {
      clearTimeout(pendingDeleteRef.current.timeoutId);
      deleteBrickMutation.mutate(pendingDeleteRef.current.id);
    }
    const timeoutId = setTimeout(() => {
      deleteBrickMutation.mutate(brick.id);
      pendingDeleteRef.current = null;
      setUndoBrickToast(null);
    }, 5000);
    pendingDeleteRef.current = { id: brick.id, timeoutId };
    setUndoBrickToast({ id: brick.id, name: brick.brick_name });
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>, nextId: string) => {
    if (e.key === "Enter") {
      e.preventDefault();
      const nextInput = document.getElementById(nextId);
      if (nextInput) nextInput.focus();
    }
  };

  // Submissions
  const handleSpecsSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData();
    formData.append("length", length);
    formData.append("breadth", breadth);
    formData.append("height", height);
    formData.append("weight", weight);
    formData.append("remarks", remarks);
    if (imageFile) formData.append("image", imageFile);
    updateSpecsMutation.mutate(formData);
  };

  const handleCtmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!ctmLoad || !ctmDate) return;
    ctmMutation.mutate({ load: parseFloat(ctmLoad), test_date: ctmDate });
  };

  const handleFlexSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!flexLoad || !flexDate) return;
    flexMutation.mutate({
      load: parseFloat(flexLoad),
      test_date: flexDate,
      span: parseFloat(flexSpan) || 100,
    });
  };

  const handleWaterStartSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!brick.weight) {
      toast.warning("Weight required", "Dry weight must be recorded in Measurements first.");
      return;
    }
    if (!waterStartDate) return;
    waterStartMutation.mutate({
      dry_weight: brick.weight,
      start_date: waterStartDate,
    });
  };

  const handleWaterCompleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!waterWetWeight || !waterCompleteDate) return;
    waterCompleteMutation.mutate({
      wet_weight: parseFloat(waterWetWeight),
      test_date: waterCompleteDate,
    });
  };

  const handleAcidStartSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!acidStartDate) return;
    acidStartMutation.mutate({ start_date: acidStartDate });
  };

  const handleAcidCompleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!acidLoad || !acidCompleteDate) return;
    acidCompleteMutation.mutate({
      load: parseFloat(acidLoad),
      test_date: acidCompleteDate,
    });
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImageFile(file);
      setImagePreview(URL.createObjectURL(file));
    }
  };

  if (isLoading) {
    return <PageLoading text="Loading brick details..." />;
  }

  if (isError || !brick) {
    return (
      <div className="max-w-md mx-auto mt-12 text-center space-y-4 animate-fade-in">
        <AlertCircle className="h-12 w-12 text-red-500 mx-auto" />
        <h3 className="text-lg font-bold text-slate-900">Error loading brick</h3>
        <p className="text-sm text-slate-500">The brick may have been deleted, or there was a network error.</p>
        <Button onClick={() => navigate("/bricks")} variant="outline">
          Back to Bricks List
        </Button>
      </div>
    );
  }

  const hasSpecs = brick.length && brick.breadth && brick.height && brick.weight;

  const displayCtmStrength = () => {
    const loadVal = parseFloat(ctmLoad) || 0;
    const lVal = parseFloat(length) || brick.length || 0;
    const bVal = parseFloat(breadth) || brick.breadth || 0;
    if (loadVal > 0 && lVal > 0 && bVal > 0) return ((loadVal * 1000) / (lVal * bVal)).toFixed(2);
    return null;
  };

  const displayFlexStrength = () => {
    const loadVal = parseFloat(flexLoad) || 0;
    const sVal = parseFloat(flexSpan) || 100;
    const bVal = parseFloat(breadth) || brick.breadth || 0;
    const hVal = parseFloat(height) || brick.height || 0;
    if (loadVal > 0 && bVal > 0 && hVal > 0) return ((3 * (loadVal * 1000) * sVal) / (2 * bVal * Math.pow(hVal, 2))).toFixed(2);
    return null;
  };

  const displayWaterPercentage = () => {
    const dry = parseFloat(waterDryWeight) || 0;
    const wet = parseFloat(waterWetWeight) || 0;
    if (dry > 0 && wet >= dry) return (((wet - dry) / dry) * 100).toFixed(2);
    return null;
  };

  const tabs = [
    { id: "specs" as const, label: "Measurements", icon: <Ruler className="h-4 w-4" /> },
    { id: "ctm" as const, label: "CTM Test", icon: <Gauge className="h-4 w-4" /> },
    { id: "flex" as const, label: "Flexural", icon: <Gem className="h-4 w-4" /> },
    { id: "water" as const, label: "Water Absorption", icon: <Droplets className="h-4 w-4" /> },
    { id: "acid" as const, label: "Acid Curing", icon: <Flame className="h-4 w-4" /> },
    { id: "custom" as const, label: "Custom Tests", icon: <Beaker className="h-4 w-4" /> },
  ];

  return (
    <div className="space-y-6 pb-12 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <Link
            to="/bricks"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-slate-900">{brick.brick_name}</h1>
              <Badge variant={brick.status === "Completed" ? "success" : "default"}>
                {brick.status}
              </Badge>
            </div>
            <p className="text-xs text-slate-500">
              Batch: <span className="font-semibold text-slate-700">{brick.batch.batch_name}</span> | Casted: {new Date(brick.casting_date).toLocaleDateString()}
            </p>
          </div>
        </div>

        <Button
          variant="danger"
          size="sm"
          icon={<Trash2 className="h-4 w-4" />}
          onClick={handleDeleteBrickClick}
          disabled={deleteBrickMutation.isPending || !!undoBrickToast}
        >
          Delete Specimen
        </Button>
      </div>

      {/* Main grid */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left sidebar */}
        <div className="space-y-6">
          {/* Photo */}
          <Card variant="glass" padding="none" className="overflow-hidden">
            <div className="h-48 bg-slate-100 border-b border-slate-200 flex items-center justify-center relative overflow-hidden">
              {brick.image ? (
                <img
                  src={brick.image.startsWith("/") ? `${API_ORIGIN}${brick.image}` : brick.image}
                  alt={brick.brick_name}
                  className="object-cover w-full h-full"
                />
              ) : (
                <div className="flex flex-col items-center gap-1 text-slate-700">
                  <Camera className="h-10 w-10" />
                  <span className="text-[10px] font-semibold uppercase tracking-wider">No Photo Logged</span>
                </div>
              )}
            </div>
            <div className="p-4 space-y-3">
              <h3 className="font-bold text-sm text-slate-900">Experimental Recipe</h3>
              <div className="space-y-1.5">
                {brick.batch.materials.map((bm: any) => (
                  <div key={bm.id} className="flex justify-between items-center bg-slate-50 border border-slate-200 rounded-xl p-2.5 text-xs">
                    <span className="font-medium text-slate-700">{bm.material_name}</span>
                    <span className="font-bold text-blue-600">
                      {bm.weight !== null && bm.weight !== undefined ? `${bm.weight} kg` : `${bm.volume} L`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Physical specs */}
          <Card variant="glass" padding="lg">
            <CardTitle subtitle="Length, Breadth, Height, and Dry Weight">Physical Specifications</CardTitle>
            <div className="grid grid-cols-2 gap-2 text-xs mt-4">
              {[
                { label: "Length", value: brick.length ? `${brick.length} mm` : "—" },
                { label: "Breadth", value: brick.breadth ? `${brick.breadth} mm` : "—" },
                { label: "Height", value: brick.height ? `${brick.height} mm` : "—" },
                { label: "Weight", value: brick.weight ? `${brick.weight} kg` : "—", icon: <Scale className="h-4 w-4 text-slate-600" /> },
              ].map(({ label, value, icon }) => (
                <div key={label} className="bg-slate-50 p-2.5 rounded-xl border border-slate-200 flex items-center justify-between">
                  <div>
                    <span className="text-slate-500 block">{label}</span>
                    <span className="font-bold text-slate-800 mt-0.5 block">{value}</span>
                  </div>
                  {icon}
                </div>
              ))}
            </div>
          </Card>
        </div>

        {/* Right side: tabs */}
        <div className="lg:col-span-2 space-y-6">
          {/* Tab navigation */}
          <Card variant="glass" padding="none">
            <div className="flex border-b border-slate-200 overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-3 text-xs font-semibold whitespace-nowrap border-b-2 transition-all
                    ${activeTab === tab.id
                      ? "border-blue-500 text-slate-900 bg-blue-50"
                      : "border-transparent text-slate-500 hover:text-slate-800 hover:bg-slate-50"}`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>
          </Card>

          {/* Tab content */}
          <Card variant="glass" padding="lg" className="min-h-[350px]">
            {/* Measurements */}
            {activeTab === "specs" && (
              <form onSubmit={handleSpecsSubmit} className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900">Record Measurements</h3>
                  <p className="text-xs text-slate-500 mt-1">Input the brick's physical specs. These are required for strength calculations.</p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <Input label="Length (mm)" type="number" step="any" placeholder="e.g. 230" value={length} onChange={(e) => setLength(e.target.value)} onKeyDown={(e) => handleKeyDown(e, "input-breadth")} id="input-length" icon={<Ruler className="h-4 w-4" />} />
                  <Input label="Breadth (mm)" type="number" step="any" placeholder="e.g. 110" value={breadth} onChange={(e) => setBreadth(e.target.value)} onKeyDown={(e) => handleKeyDown(e, "input-height")} id="input-breadth" icon={<Ruler className="h-4 w-4" />} />
                  <Input label="Height (mm)" type="number" step="any" placeholder="e.g. 75" value={height} onChange={(e) => setHeight(e.target.value)} onKeyDown={(e) => handleKeyDown(e, "input-weight")} id="input-height" icon={<Ruler className="h-4 w-4" />} />
                  <Input label="Dry Weight (kg)" type="number" step="any" placeholder="e.g. 3.2" value={weight} onChange={(e) => setWeight(e.target.value)} onKeyDown={(e) => handleKeyDown(e, "input-remarks")} id="input-weight" icon={<Weight className="h-4 w-4" />} />
                </div>

                <div className="space-y-2">
                  <label className="block text-xs font-medium text-slate-400">Brick Photo</label>
                  <div className="flex items-center gap-4">
                    <input type="file" id="photo-input" accept="image/*" onChange={handleImageChange} className="hidden" />
                    <label htmlFor="photo-input" className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 border border-slate-200 text-xs font-semibold text-slate-700 cursor-pointer transition-colors">
                      <Camera className="h-4 w-4" />
                      Select Photo
                    </label>
                    {imagePreview && (
                      <div className="h-10 w-10 border border-slate-200 rounded-lg overflow-hidden">
                        <img src={imagePreview} className="object-cover w-full h-full" alt="preview" />
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-400">Remarks</label>
                  <textarea
                    rows={3}
                    placeholder="Cracks, casting texture, or laboratory notes..."
                    value={remarks}
                    onChange={(e) => setRemarks(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50 transition-all resize-none"
                  />
                </div>

                <Button type="submit" loading={updateSpecsMutation.isPending} icon={<Save className="h-4 w-4" />}>
                  Save Measurements
                </Button>
              </form>
            )}

            {/* CTM Test */}
            {activeTab === "ctm" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Gauge className="h-5 w-5 text-green-400" />
                    Compression Testing Machine (CTM)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">Crushing tests to evaluate compressive strength load boundaries.</p>
                </div>

                {!hasSpecs ? (
                  <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 p-4 rounded-xl text-xs leading-relaxed max-w-md">
                    <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block mb-1">Measurements Required</span>
                      Record Length and Breadth in the Measurements tab before running a CTM test.
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleCtmSubmit} className="space-y-5 max-w-sm">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                      <Input label="Applied Failure Load (kN)" type="number" step={0.1} required placeholder="e.g. 250" value={ctmLoad} onChange={(e) => setCtmLoad(e.target.value)} icon={<Gauge className="h-4 w-4" />} />
                      <Input label="Test Date" type="date" required value={ctmDate} onChange={(e) => setCtmDate(e.target.value)} />

                      {displayCtmStrength() && (
                        <div className="bg-slate-100 p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Compressive Strength:</span>
                          <span className="text-sm font-bold text-blue-600">{displayCtmStrength()} MPa</span>
                        </div>
                      )}

                      <Button type="submit" loading={ctmMutation.isPending} icon={<Save className="h-4 w-4" />} className="w-full">
                        Log CTM Test Result
                      </Button>
                    </div>

                    {brick.ctmTest && (
                      <div className="p-3 border border-emerald-500/20 bg-emerald-500/5 text-emerald-400 rounded-xl text-xs flex justify-between">
                        <span>CTM result logged:</span>
                        <span className="font-bold">{brick.ctmTest.compressive_strength.toFixed(2)} MPa</span>
                      </div>
                    )}
                  </form>
                )}
              </div>
            )}

            {/* Flexural Test */}
            {activeTab === "flex" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Gem className="h-5 w-5 text-purple-400" />
                    Flexural Strength (Bending Test)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">Transverse bending tests to evaluate flexural strength capacities.</p>
                </div>

                {!brick.breadth || !brick.height ? (
                  <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 p-4 rounded-xl text-xs leading-relaxed max-w-md">
                    <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold block mb-1">Measurements Required</span>
                      Record Breadth and Height in the Measurements tab first.
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleFlexSubmit} className="space-y-5 max-w-sm">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                      <div className="grid grid-cols-2 gap-3">
                        <Input label="Failure Load (kN)" type="number" step={0.01} required placeholder="e.g. 15.5" value={flexLoad} onChange={(e) => setFlexLoad(e.target.value)} />
                        <Input label="Support Span (mm)" type="number" step={1} required value={flexSpan} onChange={(e) => setFlexSpan(e.target.value)} />
                      </div>
                      <Input label="Test Date" type="date" required value={flexDate} onChange={(e) => setFlexDate(e.target.value)} />

                      {displayFlexStrength() && (
                        <div className="bg-slate-100 p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Flexural Strength:</span>
                          <span className="text-sm font-bold text-purple-400">{displayFlexStrength()} MPa</span>
                        </div>
                      )}

                      <Button type="submit" loading={flexMutation.isPending} icon={<Save className="h-4 w-4" />} className="w-full">
                        Log Flexural Test Result
                      </Button>
                    </div>

                    {brick.flexuralTest && (
                      <div className="p-3 border border-emerald-500/20 bg-emerald-500/5 text-emerald-400 rounded-xl text-xs flex justify-between">
                        <span>Flexural result logged:</span>
                        <span className="font-bold">{brick.flexuralTest.flexural_strength.toFixed(2)} MPa</span>
                      </div>
                    )}
                  </form>
                )}
              </div>
            )}

            {/* Water Absorption */}
            {activeTab === "water" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Droplets className="h-5 w-5 text-blue-400" />
                    Water Absorption Test
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">24-hour immersion test to calculate water absorption percentage and porosity.</p>
                </div>

                {!brick.waterAbsorptionTest && (
                  <form onSubmit={handleWaterStartSubmit} className="space-y-4 max-w-sm">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                      {!brick.weight && (
                        <div className="flex items-start gap-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 p-3 rounded-xl text-xs">
                          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                          <span>Record Dry Weight in Measurements first.</span>
                        </div>
                      )}
                      <Input label="Dry Weight (kg)" type="number" step="any" value={waterDryWeight || brick.weight || ""} onChange={(e) => setWaterDryWeight(e.target.value)} placeholder="e.g. 3.2" icon={<Weight className="h-4 w-4" />} />
                      <Input label="Immersion Start Date" type="date" required value={waterStartDate} onChange={(e) => setWaterStartDate(e.target.value)} />

                      <Button type="submit" loading={waterStartMutation.isPending} icon={<Play className="h-4 w-4" />} disabled={!brick.weight} className="w-full">
                        Start Water Immersion
                      </Button>
                    </div>
                  </form>
                )}

                {brick.waterAbsorptionTest && brick.waterAbsorptionTest.wet_weight === null && (
                  <div className="space-y-6 max-w-sm">
                    <div className="bg-blue-500/10 border border-blue-500/20 text-blue-400 rounded-xl p-4 text-xs space-y-2">
                      <span className="font-bold block uppercase tracking-wide">Immersion In Progress (24h):</span>
                      <div className="flex justify-between">
                        <span>Started on:</span>
                        <span className="font-mono">{new Date(brick.waterAbsorptionTest.start_date).toLocaleDateString()}</span>
                      </div>
                    </div>

                    <form onSubmit={handleWaterCompleteSubmit} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                      <Input label="Wet Weight After Immersion (kg)" type="number" step="any" required placeholder="e.g. 3.5" value={waterWetWeight} onChange={(e) => setWaterWetWeight(e.target.value)} icon={<Weight className="h-4 w-4" />} />
                      <Input label="Test Complete Date" type="date" required value={waterCompleteDate} onChange={(e) => setWaterCompleteDate(e.target.value)} />

                      {displayWaterPercentage() && (
                        <div className="bg-slate-100 p-3 rounded-xl border border-slate-200 flex justify-between items-center">
                          <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wide">Water Absorption:</span>
                          <span className="text-sm font-bold text-blue-600">{displayWaterPercentage()}%</span>
                        </div>
                      )}

                      <Button type="submit" loading={waterCompleteMutation.isPending} icon={<Check className="h-4 w-4" />} className="w-full">
                        Complete & Log Water Test
                      </Button>
                    </form>
                  </div>
                )}

                {brick.waterAbsorptionTest && brick.waterAbsorptionTest.wet_weight !== null && (
                  <div className="space-y-4 max-w-sm">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500">Dry Weight</span>
                        <span className="font-bold text-slate-800">{brick.waterAbsorptionTest.dry_weight} kg</span>
                      </div>
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500">Wet Weight</span>
                        <span className="font-bold text-slate-800">{brick.waterAbsorptionTest.wet_weight} kg</span>
                      </div>
                      <div className="flex justify-between items-center pt-2.5 border-t border-slate-200">
                        <span className="font-bold text-slate-400 uppercase tracking-wider">Water Absorption:</span>
                        <span className="text-sm font-bold text-blue-600">{brick.waterAbsorptionTest.percentage.toFixed(2)}%</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Acid Curing */}
            {activeTab === "acid" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Flame className="h-5 w-5 text-amber-600" />
                    Acid Curing Test
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">7-day acid curing immersion test to determine compressive strength retention.</p>
                </div>

                {!brick.acidCuringTest && (
                  <form onSubmit={handleAcidStartSubmit} className="space-y-4 max-w-sm">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                      <Input label="Immersion Start Date" type="date" required value={acidStartDate} onChange={(e) => setAcidStartDate(e.target.value)} />
                      <Button type="submit" loading={acidStartMutation.isPending} icon={<Play className="h-4 w-4" />} className="w-full">
                        Start Acid Curing Immersion
                      </Button>
                    </div>
                  </form>
                )}

                {brick.acidCuringTest && brick.acidCuringTest.load === null && (
                  <div className="space-y-6 max-w-sm">
                    <div className="bg-amber-50 border border-amber-200 text-amber-700 rounded-xl p-4 text-xs space-y-2">
                      <span className="font-bold block uppercase tracking-wide">Acid Immersion In Progress (+7 Days):</span>
                      <div className="flex justify-between">
                        <span>Started on:</span>
                        <span className="font-mono">{new Date(brick.acidCuringTest.start_date).toLocaleDateString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Expected End Date:</span>
                        <span className="font-mono">{new Date(brick.acidCuringTest.end_date).toLocaleDateString()}</span>
                      </div>
                      <div className="flex justify-between font-bold text-slate-900 pt-1">
                        <span>Remaining:</span>
                        <span>
                          {Math.max(0, Math.ceil((new Date(brick.acidCuringTest.end_date).getTime() - new Date().getTime()) / (1000 * 3600 * 24)))} Days
                        </span>
                      </div>
                    </div>

                    <form onSubmit={handleAcidCompleteSubmit} className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                      <Input label="Acid Test CTM Load (kN)" type="number" step="any" required placeholder="e.g. 150" value={acidLoad} onChange={(e) => setAcidLoad(e.target.value)} icon={<Gauge className="h-4 w-4" />} />
                      <Input label="Test Log Date" type="date" required value={acidCompleteDate} onChange={(e) => setAcidCompleteDate(e.target.value)} />
                      <Button type="submit" loading={acidCompleteMutation.isPending} icon={<Check className="h-4 w-4" />} className="w-full">
                        Log Acid CTM Load & Close Test
                      </Button>
                    </form>
                  </div>
                )}

                {brick.acidCuringTest && brick.acidCuringTest.load !== null && (
                  <div className="space-y-4 max-w-sm">
                    <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3.5 text-xs">
                      <div className="flex justify-between items-center">
                        <span className="text-slate-500">Acid Test Load</span>
                        <span className="font-bold text-slate-800">{brick.acidCuringTest.load} kN</span>
                      </div>
                      <div className="flex justify-between items-center pt-2.5 border-t border-slate-200">
                        <span className="font-bold text-slate-400 uppercase tracking-wider">Acid Compressive Strength:</span>
                        <span className="text-sm font-bold text-amber-600">{brick.acidCuringTest.compressive_strength.toFixed(2)} MPa</span>
                      </div>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={() => setAcidRestartConfirm(true)}
                    >
                      Clear and Restart Test
                    </Button>
                  </div>
                )}
              </div>
            )}

            {/* Custom Tests */}
            {activeTab === "custom" && (
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <Beaker className="h-5 w-5 text-indigo-600" />
                    Custom Tests
                  </h3>
                  <p className="text-xs text-slate-500 mt-1">Log additional experimental measurements not covered by standard tests.</p>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!customTestName || !customTestValue || !customTestUnit || !customTestDate) return;
                    customTestMutation.mutate({
                      test_name: customTestName,
                      value: parseFloat(customTestValue),
                      unit: customTestUnit,
                      test_date: customTestDate,
                      notes: customTestNotes || undefined,
                    });
                  }}
                  className="space-y-5 max-w-sm"
                >
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-4">
                    <Input
                      label="Test Name"
                      placeholder="e.g. Thermal Conductivity"
                      value={customTestName}
                      onChange={(e) => setCustomTestName(e.target.value)}
                      required
                    />
                    <div className="grid grid-cols-2 gap-3">
                      <Input
                        label="Value"
                        type="number"
                        step="any"
                        placeholder="e.g. 0.75"
                        value={customTestValue}
                        onChange={(e) => setCustomTestValue(e.target.value)}
                        required
                      />
                      <Input
                        label="Unit"
                        placeholder="e.g. W/mK"
                        value={customTestUnit}
                        onChange={(e) => setCustomTestUnit(e.target.value)}
                        required
                      />
                    </div>
                    <Input
                      label="Test Date"
                      type="date"
                      required
                      value={customTestDate}
                      onChange={(e) => setCustomTestDate(e.target.value)}
                    />
                    <div>
                      <label className="block text-xs font-medium text-slate-400 mb-1.5">Notes (Optional)</label>
                      <textarea
                        rows={2}
                        placeholder="Observation notes..."
                        value={customTestNotes}
                        onChange={(e) => setCustomTestNotes(e.target.value)}
                        className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-500/50 transition-all resize-none"
                      />
                    </div>

                    <Button type="submit" loading={customTestMutation.isPending} icon={<Save className="h-4 w-4" />} className="w-full">
                      Log Custom Test Result
                    </Button>
                  </div>
                </form>

                {brick.customTests && brick.customTests.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Logged Custom Tests</h4>
                    {brick.customTests.map((ct: any) => (
                      <div key={ct.id} className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs">
                        <div className="flex justify-between items-center mb-1.5">
                          <span className="font-bold text-slate-800">{ct.test_name}</span>
                          <Badge variant="info">{ct.value} {ct.unit}</Badge>
                        </div>
                        <span className="text-slate-500">Date: {new Date(ct.test_date).toLocaleDateString()}</span>
                        {ct.notes && <p className="text-slate-400 mt-1">{ct.notes}</p>}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        open={deleteConfirmBrick}
        onClose={() => setDeleteConfirmBrick(false)}
        title="Delete Specimen"
        description="This action is permanent."
        size="sm"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setDeleteConfirmBrick(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={deleteBrickMutation.isPending}
              onClick={handleDeleteConfirm}
            >
              Delete
            </Button>
          </div>
        }
      >
        <div className="flex items-start gap-3 bg-red-50 border border-red-100 rounded-xl p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-red-100 text-red-600">
            <AlertCircle className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-800">
              Are you sure you want to delete specimen "{brick?.brick_name}"?
            </p>
            <p className="text-xs text-slate-500 mt-1">
              This will permanently delete all logged test results (CTM, flexural, water absorption, acid curing) and associated data.
            </p>
          </div>
        </div>
      </Modal>

      {/* Acid Restart Confirmation Modal */}
      <Modal
        open={acidRestartConfirm}
        onClose={() => setAcidRestartConfirm(false)}
        title="Restart Acid Curing Test"
        description="Clear current data and restart."
        size="sm"
        footer={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setAcidRestartConfirm(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={acidStartMutation.isPending}
              onClick={() => {
                setAcidRestartConfirm(false);
                setAcidLoad("");
                acidStartMutation.mutate({ start_date: new Date().toISOString().split("T")[0] });
              }}
            >
              Restart
            </Button>
          </div>
        }
      >
        <div className="flex items-start gap-3 bg-amber-50 border border-amber-100 rounded-xl p-3.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
            <AlertCircle className="h-4 w-4" />
          </div>
          <div>
            <p className="text-sm font-medium text-slate-800">
              Do you want to clear and restart the Acid Curing test?
            </p>
            <p className="text-xs text-slate-500 mt-1">
              This will clear the current acid curing load data and start a new cycle.
            </p>
          </div>
        </div>
      </Modal>

      {/* Undo toast */}
      {undoBrickToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center justify-between gap-4 bg-white border border-red-200 px-5 py-3 rounded-2xl shadow-2xl shadow-slate-300/50 animate-fade-in max-w-sm w-[90%]">
          <div className="flex items-center gap-2">
            <AlertCircle className="h-5 w-5 text-red-400 shrink-0" />
            <span className="text-xs font-semibold text-slate-800 truncate max-w-[180px]">
              Deleted "{undoBrickToast.name}"
            </span>
          </div>
          <button
            onClick={() => {
              if (pendingDeleteRef.current) {
                clearTimeout(pendingDeleteRef.current.timeoutId);
                pendingDeleteRef.current = null;
              }
              setUndoBrickToast(null);
            }}
            className="px-3 py-1 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg text-[10px] uppercase tracking-wider transition-colors shrink-0"
          >
            Undo
          </button>
        </div>
      )}

      <NavigationBlocker isDirty={isDirty} onSaveDraft={saveDraft} onDiscard={clearDraft} />

      <ToastContainer toasts={toast.toasts} onDismiss={toast.dismissToast} />
    </div>
  );
};
