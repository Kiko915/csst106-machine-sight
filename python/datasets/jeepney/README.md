# Jeepney dataset (Lab 6, Part 2)

A one-class object detection dataset in YOLO format: **jeepney**, the Philippine public utility vehicle that the COCO classes do not include (the pre-trained YOLOv11n calls it a truck or a bus).

| Split | Images | Jeepney boxes | Used for |
| --- | --- | --- | --- |
| train | 186 | 271 | training |
| val | 46 | 68 | validation during training and the final metrics |
| test | 12 | 19 | held out for Part 4, never seen in training |
| **total** | **244** | **358** | |

Most photos (184) have one jeepney; the rest have up to eight, in terminals and parking lots.

## Layout

```
data.yaml            dataset config (train/val/test folders, nc: 1, names: ['jeepney'])
images/{train,val,test}/jeep_NNNN.jpg
labels/{train,val,test}/jeep_NNNN.txt   one line per jeepney: 0 x_center y_center width height (normalized 0..1)
sources.csv          title, author, license and Commons page of every photo
proposals.json       vehicle boxes proposed by YOLOv11x before review
review.json          the review decision for every photo
split.json           which photo is in which split
```

`images/` and `raw/` are not in git (about 50 MB each). Rebuild them with the steps below.

## How it was made

1. **Collection.** `python/tools/fetch_jeepney_images.py` searched Wikimedia Commons' *Jeepneys* category tree (all province subcategories, excluding interiors, drivers, modern jeepneys and multicabs) and kept 1,255 freely licensed JPEGs at least 800 px wide. Commons uploads come in numbered series of near-identical shots, so the script took **one photo per series** (434 series), then 300 of them at random (seed 106), downloaded at 960 px wide. The site's sample photos and the rest of their series were excluded, so Part 4 can test on them.
2. **Annotation, model-assisted.** `python/tools/jeepney_dataset.py prelabel` ran YOLOv11x (COCO, the largest model) on every photo at a low threshold (0.15) to propose car, bus and truck boxes: 1,505 proposals in all. Every photo was then reviewed on numbered contact sheets (`sheets`), and the decision written to `review.json`:
   - **keep**: proposals that are jeepneys (316 boxes: 249 had been proposed as *truck*, 63 as *bus*, 4 as *car*),
   - **add**: 42 boxes placed by hand on a coordinate grid (`grid`), mostly where the proposal covered only the front of a long jeepney, plus a few jeepneys the detector missed,
   - **drop**: 56 photos with no usable jeepney (interiors, close-ups of details, aerial views with tiny vehicles, vans and minibuses, modern jeepneys, near-duplicates of other photos).
   Proposals that were trucks, buses, vans, cars or tricycles were left out, so they act as negative examples.
3. **Split.** `build` shuffles the usable photos (seed 106) and splits them 12 test / 20% val / rest train. Three pairs of photos show the same vehicle (same plate number); each pair is kept in the same split (`same_vehicle_as` in `review.json`).
4. **Check.** `check` draws the final labels for a last look before training.

## Rebuild

From the project root (the review decisions are already in `review.json`):

```bash
python python/tools/fetch_jeepney_images.py list
python python/tools/fetch_jeepney_images.py download 300
python python/tools/jeepney_dataset.py prelabel   # needs ultralytics; writes proposals.json
python python/tools/jeepney_dataset.py build
```

## Credits

All photos are from Wikimedia Commons under free licenses. The 244 in the dataset are CC0 (64), public domain (60), CC BY-SA 4.0 (56), CC BY-SA 3.0 (43), CC BY-SA 2.0 (4), CC BY 4.0 (5), CC BY 3.0 (7) and CC BY 2.0 (5), taken by 85 photographers, most by Judgefloro (110). The author, license and source page of every downloaded photo are in `sources.csv`. The labels in this folder are original work.
