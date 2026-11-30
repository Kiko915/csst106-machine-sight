"""
Lab 6: YOLOv11 Object Detection with Ultralytics.

  Part 1  Detect objects with the pre-trained YOLOv11n model (images, a video
          file or the webcam).
  Part 2  Prepare a custom dataset in YOLO format (images + one .txt label
          file per image: "class cx cy w h", normalized 0..1) and a data.yaml.
          This project's dataset is python/datasets/jeepney (one class,
          "jeepney"), built with python/tools/jeepney_dataset.py.
  Part 3  Train YOLOv11n on it (100 epochs at 640, as on the lab sheet) and
          read the metrics (precision, recall, mAP50, mAP50-95).
  Part 4  Evaluate the trained model on held-out images and run it on new ones.

Examples, from the project root:
  python python/lab06_yolo.py detect public/samples/street-quezon-city.jpg
  python python/lab06_yolo.py detect 0                      # webcam
  python python/lab06_yolo.py train python/datasets/jeepney/data.yaml
  python python/lab06_yolo.py val python/runs/lab06/jeepney/weights/best.pt python/datasets/jeepney/data.yaml
  python python/lab06_yolo.py predict python/runs/lab06/jeepney/weights/best.pt public/samples/street-quezon-city.jpg
  python python/lab06_yolo.py export python/runs/lab06/jeepney/weights/best.pt   # ONNX for the web workbench

A minimal data.yaml:
  path: path/to/dataset
  train: images/train
  val: images/val
  test: images/test
  nc: 1
  names: ['jeepney']

Requires: pip install ultralytics (with a PyTorch build that matches your
NumPy; PyTorch 2.2 needs numpy<2). Google Colab with a GPU trains in minutes;
on a 6-core laptop CPU the 100 epochs take a few hours.
"""
import argparse
from pathlib import Path

from ultralytics import YOLO

RUNS = Path(__file__).resolve().parent / "runs" / "lab06"

parser = argparse.ArgumentParser()
sub = parser.add_subparsers(dest="cmd", required=True)
d = sub.add_parser("detect", help="pre-trained YOLOv11n on an image, video, folder or webcam index")
d.add_argument("source")
d.add_argument("--conf", type=float, default=0.25)
t = sub.add_parser("train", help="train YOLOv11n on a custom dataset")
t.add_argument("data")
t.add_argument("--epochs", type=int, default=100)
t.add_argument("--imgsz", type=int, default=640)
t.add_argument("--batch", type=int, default=16)
t.add_argument("--workers", type=int, default=8, help="data loader processes; use 2 on a laptop with 8 GB RAM")
t.add_argument("--name", default="jeepney")
v = sub.add_parser("val", help="evaluate trained weights on the validation or test split")
v.add_argument("weights")
v.add_argument("data")
v.add_argument("--split", default="test", choices=["val", "test"])
p = sub.add_parser("predict", help="run a trained model on new data")
p.add_argument("weights")
p.add_argument("source")
p.add_argument("--conf", type=float, default=0.25)
e = sub.add_parser("export", help="export trained weights to ONNX")
e.add_argument("weights")
args = parser.parse_args()


def report(metrics, label):
    """Precision, recall and mAP as Ultralytics computes them (IoU 0.5 and 0.5:0.95)."""
    b = metrics.box
    print(f"{label}: precision {b.mp:.3f}  recall {b.mr:.3f}  mAP50 {b.map50:.3f}  mAP50-95 {b.map:.3f}")


if args.cmd == "detect":
    model = YOLO("yolo11n.pt")  # downloads the COCO weights on first use
    source = int(args.source) if args.source.isdigit() else args.source
    for r in model.predict(source, conf=args.conf, save=True, stream=True, show=isinstance(source, int)):
        counts = {}
        for c in r.boxes.cls.tolist():
            counts[r.names[int(c)]] = counts.get(r.names[int(c)], 0) + 1
        print(f"{r.path}: {counts}  ({r.speed['inference']:.0f} ms)")

elif args.cmd == "train":
    # Transfer learning: start from the COCO weights, so the backbone already
    # knows vehicles, and fine-tune every layer on the new class.
    model = YOLO("yolo11n.pt")
    model.train(data=args.data, epochs=args.epochs, imgsz=args.imgsz, batch=args.batch, workers=args.workers,
                project=str(RUNS), name=args.name, exist_ok=True, seed=106, deterministic=True, plots=True)
    report(model.val(data=args.data, split="val", project=str(RUNS), name=f"{args.name}-val", exist_ok=True), "validation")

elif args.cmd == "val":
    model = YOLO(args.weights)
    report(model.val(data=args.data, split=args.split, project=str(RUNS), name=f"{Path(args.weights).parents[1].name}-{args.split}",
                     exist_ok=True, plots=True), args.split)

elif args.cmd == "predict":
    model = YOLO(args.weights)
    for r in model.predict(args.source, conf=args.conf, save=True, stream=True, project=str(RUNS), name="predict", exist_ok=True):
        print(r.path, [(r.names[int(c)], round(float(s), 2)) for c, s in zip(r.boxes.cls, r.boxes.conf)])

elif args.cmd == "export":
    print(YOLO(args.weights).export(format="onnx", imgsz=640, opset=17))
