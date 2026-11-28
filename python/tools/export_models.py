"""
Export the pre-trained models used by the web workbench to ONNX.

  public/models/yolo11n.onnx       YOLOv11n (Ultralytics), COCO, 640 x 640   (Lab 6)
  public/models/deeplabv3.onnx     DeepLabV3 MobileNetV3-Large (torchvision),
                                   PASCAL VOC classes, any input size        (Lab 7)

Run from the project root:  python python/tools/export_models.py [yolo|deeplab]
"""
from pathlib import Path
import shutil

import torch
import torchvision
from ultralytics import YOLO

OUT = Path(__file__).resolve().parents[2] / "public" / "models"
OUT.mkdir(parents=True, exist_ok=True)


def export_yolo():
    model = YOLO("yolo11n.pt")  # downloads the official weights on first use
    path = model.export(format="onnx", imgsz=640, opset=17, simplify=False, dynamic=False)
    shutil.copy(path, OUT / "yolo11n.onnx")
    print("YOLOv11n ->", OUT / "yolo11n.onnx")


class OnlyOut(torch.nn.Module):
    """DeepLab returns a dict with 'out' and 'aux'; the browser needs only 'out'."""

    def __init__(self, net):
        super().__init__()
        self.net = net

    def forward(self, x):
        return self.net(x)["out"]


def export_deeplab():
    weights = torchvision.models.segmentation.DeepLabV3_MobileNet_V3_Large_Weights.DEFAULT
    net = torchvision.models.segmentation.deeplabv3_mobilenet_v3_large(weights=weights).eval()
    # Height and width stay dynamic so the browser can keep the aspect ratio
    # (torchvision's preset resizes the shorter side to 520 without cropping)
    dummy = torch.randn(1, 3, 520, 520)
    torch.onnx.export(
        OnlyOut(net),
        dummy,
        OUT / "deeplabv3.onnx",
        input_names=["input"],
        output_names=["out"],
        dynamic_axes={"input": {2: "height", 3: "width"}, "out": {2: "height", 3: "width"}},
        opset_version=17,
    )
    print("DeepLabV3 ->", OUT / "deeplabv3.onnx")
    print("classes:", weights.meta["categories"])


if __name__ == "__main__":
    import sys

    which = sys.argv[1:] or ["yolo", "deeplab"]
    if "yolo" in which:
        export_yolo()
    if "deeplab" in which:
        export_deeplab()
