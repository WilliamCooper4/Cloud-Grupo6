import { withTagName } from 'selenium-webdriver';
import {Local, Counter, Leitura} from '../models/db.config.js';
import mongoose from 'mongoose';

const allowedRoles = ['ADM', 'MNT'];

export const AddLocal = async (req, res, next) => {
  try {
    const { nome, local, domain, userId, controllerId } = req.body ?? {};
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    if (!allowedRoles.includes(isAdmin)) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can't add controllers"});
    };

    const loc = await Local.create({nome, local, domain, userId, controllerId});
    
    return res.status(201).json({ success: true, msg: "Controller was registered successfully!", creat: loc});

  } catch(err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({success: false, msg: Object.values(err.errors).map(e => e.message)});
    }
    if (err.name === "CastError" && err.kind === "ObjectId") {
      return res.status(400).json({success: false, msg: "Invalid ID"});
    }
    return res.status(400).json({success: false, msg: err.message});
  };
};

export const EditLocal = async (req, res, next) => {
  try {
    const { nome, local, domain, userId, controllerId } = req.body;
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    const { id } = req.params;
    const _id = id;

    const localF = await Local.findById(_id);
    if (!localF) return res.status(404).json({success: false, msg: "Local not found"});

    const isOwnProfile = requestingUser.sub.toString() === localF.userId;

    if (!allowedRoles.includes(isAdmin) && !isOwnProfile) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can't update local"});
    };

    if (!_id) return res.status(400).json({success: false, msg: "Id not found"});

    if(nome) localF.nome = nome;

    if(local) localF.local = local;

    if (isAdmin === 'ADM') {
      if(domain) localF.domain = domain;
      if(userId) localF.userId = userId;
      if(controllerId) localF.controllerId = controllerId;
    }

    await localF.save();
    return res.json({success: true, msg: "Local updated successfully", data: localF.toObject()});

  } catch(err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({success: false, msg: Object.values(err.errors).map(e => e.message)});
    }
    if (err.name === "CastError" && err.kind === "ObjectId") {
      return res.status(400).json({success: false, msg: "Invalid ID"});
    }
    return res.status(400).json({success: false, msg: err.message});
  };
};

export const GetLocalById = async (req, res, next) => {
  try {
    const { id } = req.params;
    let {month, year} = req.query;
    //para filtrar por mês e ano

    const requestingUser = req.user;
    const _id = requestingUser.sub || requestingUser._id;
    const isAdmin = requestingUser.accessAdmin;

    console.log(month, year);

    const today = new Date();
    const lastMonth = today.getMonth() === 0 ? 12 : today.getMonth();
    const lastYear = today.getMonth() === 0 ? today.getFullYear() - 1 : today.getFullYear();

    month = month ? parseInt(month) : lastMonth;
    year = year ? parseInt(year) : lastYear;

    const startDate = new Date(year, month - 1, 1).toISOString();  // primeiro dia do mês
    const endDate = new Date(year, month, 1).toISOString();

    if (!_id) return res.status(400).json({success: false, msg: "Id not found"});

    const local = await Local.aggregate([
      { $match: { _id: new mongoose.Types.ObjectId(id) } },
      { $lookup: {
          from: 'contadores',
          let: { localId: { $toString: '$_id' } }, // ← converte ObjectId para String
          pipeline: [
            {
              $match: { $expr: { $eq: ['$id_local', '$$localId'] }}
            },
            {
              $lookup: {
                from: 'leituras',
                let: { contId: { $toString: '$_id' } }, // ← converte ObjectId para String
                pipeline: [
                  { 
                    $match: { 
                      $expr: { 
                        $and: [
                          { $eq: ['$id_contador', '$$contId'] },
                          { $gte: ['$createdAt', startDate] }, 
                          { $lt: ['$createdAt', endDate] }
                        ]
                      }
                    }
                  },
                  { $project: { _id: 0, id_contador: 0, updatedAt: 0, __v: 0  }}
                ],
                as: 'leituras'
              }
            },
            { $project: { id_local: 0, id_controlo: 0, __v: 0  }}
          ],
          as: 'contadores'
        }
      },
      { $project: { _id: 0, controllerId: 0, userId: 0, __v: 0  }}
    ]);

    if (!local.length) return res.status(404).json({success: false, msg: "Local not found"});

    const isOwnProfile = requestingUser.sub.toString() === local[0].userId;
    if (!allowedRoles.includes(isAdmin) && !isOwnProfile)
      return res.status(403).json({success: false, msg: "Unauthorized"});

    res.json({success: true, data: local[0]});
  } catch(err) {
    if (err.name === "CastError" && err.kind === "ObjectId")
      return res.status(400).json({success: false, msg: "Invalid ID"});
    return res.status(400).json({success: false, msg: err.message});
  }
};

export const GetyourLocals = async (req, res, next) => {
  try {
    const { manuntencao: manutencaoBody } = req.body || {};
    const { manuntencao: manutencaoQuery } = req.query || {};
    const manutencao = manutencaoBody || (manutencaoQuery === 'true' || manutencaoQuery === true);
    const requestingUser = req.user;

    const _id = requestingUser.sub;
    const type = requestingUser.accessAdmin;
    let resp

    const page = req.body?.page ?? req.query?.page ?? 1;
    const limit = 50;
    const skip = (page - 1) * limit;

    if (manutencao === true && type) {
      if (allowedRoles.includes(type)) {
        resp = await Local.aggregate([
          { $match: { } },
          { $skip: skip },
          { $limit: limit},
          { $project: { __v: 0 }}
        ]);
      } else {
        resp = await Local.aggregate([
          { $match: { domain: type } },
          { $skip: skip },
          { $limit: limit},
          { $project: { __v: 0  }}
        ]);
      }
    }else {
      resp = await Local.aggregate([
        { $match: { userId: _id } },
        { $skip: skip },
        { $limit: limit},
        { $project: { userId: 0, __v: 0  }}
      ]);
    };
    return res.status(200).json({success:true, data:resp})
  } catch(err) {
    if (err.name === "ValidationError") {
      return res.status(400).json({success: false, msg: Object.values(err.errors).map(e => e.message)});
    }
    if (err.name === "CastError" && err.kind === "ObjectId") {
      return res.status(400).json({success: false, msg: "Invalid ID"});
    }
    return res.status(400).json({success: false, msg: err.message});
  };
};

export const DeleteLocals = async (req, res, next) => {
  try {
    const requestingUser = req.user;

    const isAdmin = requestingUser.accessAdmin;

    const { id } = req.params;
    const _id = id;

    if (!_id) return res.status(400).json({success: false, msg: "Id not found"});

    const localF = await Local.findById(_id);
    if (!localF) return res.status(404).json({success: false, msg: "Local not found"});

    if (!allowedRoles.includes(isAdmin)) {
      return res.status(403).json({success: false, msg: "Unauthorized: You can't delete this local"});
    };

    const contadores = await Counter.find({ id_local: _id });

    for (const contador of contadores) {
      await Leitura.deleteMany({ id_contador: contador._id.toString() });
    }

    await Counter.deleteMany({ id_local: _id });
    await localF.deleteOne();

    return res.status(200).json({success: true, msg: "Local and related data deleted successfully"});
  } catch(err) {
    if (err.name === "CastError" && err.kind === "ObjectId")
      return res.status(400).json({success: false, msg: "Invalid ID"});
    return res.status(400).json({success: false, msg: err.message});
  };
};
