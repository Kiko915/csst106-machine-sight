# Python lab programs

OpenCV and scikit-learn versions of the seven labs, as the lab sheets ask for. Each script uses the same sample photos and settings as the web workbench, prints its measurements and saves figures to `python/outputs/labNN/`. The saved `output.txt` in each folder is the console output from the run used in the report.

| Lab | Script | What it does |
| --- | --- | --- |
| 1 | `lab01_images.py` | Shape, data type, BGR channels, grayscale, pixel access, crop, resize, rotate |
| 2 | `lab02_edge_detection.py` | Sobel and Canny side by side; Canny thresholds and blur size |
| 3 | `lab03_histogram.py` | Global equalization, CLAHE, contrast stretching, color equalization |
| 4 | `lab04_feature_matching.py` | SURF, U-SURF, SIFT and ORB matching on a rotated, scaled pair |
| 5 | `lab05_eigenfaces.py` | LFW faces, PCA with whitening, Eigenfaces, RBF SVM, failure analysis |
| 6 | `lab06_yolo.py` | YOLOv11n detection; training YOLOv11n on the jeepney dataset, evaluating it and exporting it to ONNX |
| 7 | `lab07_segmentation.py` | Otsu, adaptive, region growing, watershed, Canny contours, DeepLabV3 |

Run them from the project root, for example:

```bash
pip install -r python/requirements.txt
python python/lab02_edge_detection.py                 # uses the sample photo
python python/lab02_edge_detection.py my_photo.jpg    # or your own image
python python/lab04_feature_matching.py --angle 0     # U-SURF case: no rotation
python python/lab07_segmentation.py public/samples/pedestrians.jpg --light-objects --semantic
python python/lab06_yolo.py train python/datasets/jeepney/data.yaml --workers 2   # Lab 6 Part 3: 100 epochs
python python/lab06_yolo.py val python/runs/lab06/jeepney/weights/best.pt python/datasets/jeepney/data.yaml
```

Notes:

- **SURF (Lab 4)** is patented and is not included in the standard pip builds of OpenCV, including `opencv-contrib-python`. The script detects this and runs SIFT and ORB only. The web workbench has its own SURF implementation, so the SURF results in the report come from there.
- **YOLO and DeepLabV3 (Labs 6 and 7)** need PyTorch. PyTorch 2.2 does not work with NumPy 2 (`RuntimeError: Numpy is not available`), so install `numpy<2` with it, or use a newer PyTorch. The jeepney model in the report was trained on a laptop CPU (Ryzen 5 5600H) in about two hours; Google Colab with a GPU does it in minutes.

## Lab 6 dataset

`datasets/jeepney/` is the custom dataset for Lab 6 Parts 2 to 4: 244 Wikimedia Commons photos with 358 jeepney boxes in YOLO format. How it was collected and annotated, and how to rebuild the photos, is in [datasets/jeepney/README.md](datasets/jeepney/README.md).

## Tools

- `tools/export_models.py` exports YOLOv11n and DeepLabV3 to ONNX for the workbench (`public/models/`).
- `tools/print_report.py` prints the site's `/report` page to an A4 PDF with headless Chrome, with page numbers in the contents (needs PyMuPDF).
- `tools/fetch_jeepney_images.py` and `tools/jeepney_dataset.py` collect and annotate the Lab 6 jeepney dataset.
- `tools/lab06_figures.py` makes the Lab 6 Parts 2 to 4 figures for the report (`public/results/lab06/`).
- `tools/prepare_lfw.py` writes the LFW faces used by the Lab 5 workbench (`public/data/lfw/`) and a scikit-learn reference run.
