const mongoose = require('mongoose');

class BaseRepository {
  constructor(model) {
    if (!model) throw new Error('A Mongoose model must be provided');
    this.model = model;
  }

  async create(data) {
    const doc = new this.model(data);
    return doc.save();
  }

  async findById(id, { lean = false, populate = null } = {}) {
    if (!mongoose.isValidObjectId(id)) return null;
    let q = this.model.findById(id);
    if (populate) q = q.populate(populate);
    return lean ? q.lean().exec() : q.exec();
  }

  async findOne(filter = {}, { lean = false, populate = null } = {}) {
    let q = this.model.findOne(filter);
    if (populate) q = q.populate(populate);
    return lean ? q.lean().exec() : q.exec();
  }

  async find(filter = {}, { sort = {}, limit = 0, skip = 0, lean = false, populate = null } = {}) {
    let q = this.model.find(filter).sort(sort).skip(skip);
    if (limit) q = q.limit(limit);
    if (populate) q = q.populate(populate);
    return lean ? q.lean().exec() : q.exec();
  }

  async paginate(filter = {}, { page = 1, perPage = 20, sort = {}, populate = null, lean = false } = {}) {
    const skip = (page - 1) * perPage;
    const items = await this.find(filter, { sort, limit: perPage, skip, lean, populate });
    const total = await this.model.countDocuments(filter);
    return { items, total, page, perPage, pages: Math.ceil(total / perPage) };
  }

  async updateById(id, update, { newDocument = true } = {}) {
    if (!mongoose.isValidObjectId(id)) throw new Error('Invalid id');
    return this.model.findByIdAndUpdate(id, update, { new: newDocument }).exec();
  }

  async deleteById(id) {
    if (!mongoose.isValidObjectId(id)) throw new Error('Invalid id');
    return this.model.findByIdAndDelete(id).exec();
  }

  async upsert(filter, update) {
    return this.model.findOneAndUpdate(filter, update, { upsert: true, new: true }).exec();
  }

  async insertMany(docs, { ordered = false } = {}) {
    return this.model.insertMany(docs, { ordered });
  }
}

module.exports = BaseRepository;
